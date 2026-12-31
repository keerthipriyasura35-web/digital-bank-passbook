const fs = require('fs');
const path = require('path');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const AppError = require('../utils/appError');
const { maskAccountNumber } = require('../utils/helpers');
const { paiseToRupees } = require('../utils/money');
const { recordActivity, getUserActivities } = require('../services/activityLogService');
const { uploadsDir } = require('../middleware/uploadMiddleware');

async function computeAccountTotals(userId, accountId) {
  const agg = await Transaction.aggregate([
    {
      $match: {
        userId,
        accountId,
        status: 'completed',
      },
    },
    {
      $group: {
        _id: '$transactionType',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  let totalDepositsPaise = 0;
  let totalWithdrawalsPaise = 0;
  let totalTransactions = 0;

  for (const row of agg) {
    if (row._id === 'deposit') totalDepositsPaise = row.total;
    if (row._id === 'withdrawal') totalWithdrawalsPaise = row.total;
    totalTransactions += row.count;
  }

  return { totalDepositsPaise, totalWithdrawalsPaise, totalTransactions };
}

function serializeTransaction(txn) {
  return {
    id: txn._id,
    transactionId: txn.transactionId,
    transactionType: txn.transactionType,
    amount: paiseToRupees(txn.amount),
    amountPaise: txn.amount,
    description: txn.description,
    transactionDate: txn.transactionDate,
    balanceAfterTransaction: paiseToRupees(txn.balanceAfterTransaction),
    status: txn.status,
  };
}

/**
 * GET /api/accounts/me
 * Retrieve full dashboard & account details for the authenticated user.
 */
async function getAccountDetails(req, res, next) {
  try {
    const account = await Account.findOne({ userId: req.user._id });
    if (!account) {
      return next(new AppError('Bank account not found for this user.', 404));
    }

    const [totals, recentTransactions] = await Promise.all([
      computeAccountTotals(req.user._id, account._id),
      Transaction.find({ userId: req.user._id, accountId: account._id })
        .sort({ transactionDate: -1, _id: -1 })
        .limit(5)
        .lean(),
    ]);

    const recentActivities = getUserActivities(req.user._id, 8);

    res.status(200).json({
      success: true,
      data: {
        user: req.user.toSafeObject(),
        account: {
          accountNumberMasked: maskAccountNumber(account.accountNumber),
          accountNumberLast4: String(account.accountNumber).slice(-4),
          accountType: account.accountType,
          balance: paiseToRupees(account.balance),
          balancePaise: account.balance,
          createdAt: account.createdAt,
        },
        summary: {
          totalDeposits: paiseToRupees(totals.totalDepositsPaise),
          totalWithdrawals: paiseToRupees(totals.totalWithdrawalsPaise),
          totalTransactions: totals.totalTransactions,
        },
        recentTransactions: recentTransactions.map(serializeTransaction),
        recentActivities,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/accounts/balance
 * Retrieve the authenticated user's current simulated balance and totals.
 */
async function getAccountBalance(req, res, next) {
  try {
    const account = await Account.findOne({ userId: req.user._id });
    if (!account) {
      return next(new AppError('Bank account not found for this user.', 404));
    }

    const totals = await computeAccountTotals(req.user._id, account._id);

    res.status(200).json({
      success: true,
      data: {
        accountNumberMasked: maskAccountNumber(account.accountNumber),
        accountType: account.accountType,
        balance: paiseToRupees(account.balance),
        totalDeposits: paiseToRupees(totals.totalDepositsPaise),
        totalWithdrawals: paiseToRupees(totals.totalWithdrawalsPaise),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/accounts/profile
 * Update only safe profile fields (name, phone, accountType).
 */
async function updateProfile(req, res, next) {
  try {
    const { name, phone, accountType } = req.body;
    const userUpdates = {};
    const changedFields = [];

    if (name !== undefined && name.trim() !== req.user.name) {
      userUpdates.name = name.trim();
      changedFields.push('name');
    }
    if (phone !== undefined && phone.trim() !== req.user.phone) {
      userUpdates.phone = phone.trim();
      changedFields.push('phone');
    }

    let updatedUser = req.user;
    if (Object.keys(userUpdates).length > 0) {
      updatedUser = await User.findByIdAndUpdate(req.user._id, userUpdates, {
        new: true,
        runValidators: true,
      }).select('-password');
    }

    let account = await Account.findOne({ userId: req.user._id });
    if (!account) {
      return next(new AppError('Bank account not found for this user.', 404));
    }

    if (accountType !== undefined && accountType !== account.accountType) {
      account = await Account.findOneAndUpdate(
        { _id: account._id, userId: req.user._id },
        { accountType },
        { new: true, runValidators: true }
      );
      changedFields.push('account type');
    }

    if (changedFields.length > 0) {
      recordActivity({
        userId: req.user._id,
        activityType: 'PROFILE_UPDATE',
        description: `Updated profile fields: ${changedFields.join(', ')}`,
      });
    }

    res.status(200).json({
      success: true,
      message:
        changedFields.length > 0
          ? 'Profile information updated successfully.'
          : 'No changes were detected.',
      data: {
        user: updatedUser.toSafeObject(),
        account: {
          accountNumberMasked: maskAccountNumber(account.accountNumber),
          accountType: account.accountType,
          balance: paiseToRupees(account.balance),
          createdAt: account.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

function removeOldAvatarFile(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/')) return;
  const filename = path.basename(avatarUrl);
  const fullPath = path.join(uploadsDir, filename);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

/**
 * POST /api/accounts/avatar
 * Upload a profile picture using Multer (optional profile enhancement).
 */
async function uploadAvatarHandler(req, res, next) {
  try {
    if (!req.file) {
      return next(new AppError('Please select an image file (JPG, PNG, or WEBP) to upload.', 400));
    }

    const oldAvatarUrl = req.user.avatarUrl;
    const newAvatarUrl = `/uploads/${req.file.filename}`;

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { avatarUrl: newAvatarUrl },
      { new: true }
    ).select('-password');

    removeOldAvatarFile(oldAvatarUrl);

    recordActivity({
      userId: req.user._id,
      activityType: 'AVATAR_UPDATE',
      description: 'Updated profile photo',
    });

    res.status(200).json({
      success: true,
      message: 'Profile photo updated successfully.',
      data: {
        user: updatedUser.toSafeObject(),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/accounts/avatar
 * Remove the user's optional profile photo (permitted profile info deletion).
 */
async function deleteAvatarHandler(req, res, next) {
  try {
    const oldAvatarUrl = req.user.avatarUrl;
    if (!oldAvatarUrl) {
      return res.status(200).json({
        success: true,
        message: 'No profile photo is currently set.',
        data: { user: req.user.toSafeObject() },
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { avatarUrl: null },
      { new: true }
    ).select('-password');

    removeOldAvatarFile(oldAvatarUrl);

    recordActivity({
      userId: req.user._id,
      activityType: 'AVATAR_DELETE',
      description: 'Removed profile photo',
    });

    res.status(200).json({
      success: true,
      message: 'Profile photo removed successfully.',
      data: { user: updatedUser.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAccountDetails,
  getAccountBalance,
  updateProfile,
  uploadAvatarHandler,
  deleteAvatarHandler,
  serializeTransaction,
};
