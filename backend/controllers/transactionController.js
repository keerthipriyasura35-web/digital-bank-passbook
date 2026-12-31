const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/appError');
const { processDeposit, processWithdrawal } = require('../services/transactionService');
const { recordActivity } = require('../services/activityLogService');
const { parseDateBound } = require('../utils/helpers');
const { paiseToRupees, formatPaise } = require('../utils/money');
const { serializeTransaction } = require('./accountController');

/**
 * POST /api/transactions/deposit
 * Record a simulated deposit and atomically credit the account balance.
 */
async function createDeposit(req, res, next) {
  try {
    const { amountPaise, description } = req.validatedTransaction;

    const { account, transaction } = await processDeposit({
      userId: req.user._id,
      amountPaise,
      description,
    });

    recordActivity({
      userId: req.user._id,
      activityType: 'DEPOSIT',
      description: `Simulated deposit of ${formatPaise(amountPaise)} (${transaction.transactionId})`,
    });

    res.status(201).json({
      success: true,
      message: `Deposit of ${formatPaise(amountPaise)} completed successfully.`,
      data: {
        transaction: serializeTransaction(transaction),
        newBalance: paiseToRupees(account.balance),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/transactions/withdraw
 * Record a simulated withdrawal and atomically debit the account balance.
 */
async function createWithdrawal(req, res, next) {
  try {
    const { amountPaise, description } = req.validatedTransaction;

    const { account, transaction } = await processWithdrawal({
      userId: req.user._id,
      amountPaise,
      description,
    });

    recordActivity({
      userId: req.user._id,
      activityType: 'WITHDRAWAL',
      description: `Simulated withdrawal of ${formatPaise(amountPaise)} (${transaction.transactionId})`,
    });

    res.status(201).json({
      success: true,
      message: `Withdrawal of ${formatPaise(amountPaise)} completed successfully.`,
      data: {
        transaction: serializeTransaction(transaction),
        newBalance: paiseToRupees(account.balance),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/transactions
 * Retrieve the authenticated user's transaction history with search, filters, and sorting.
 * Query params: search, type (deposit|withdrawal), from (YYYY-MM-DD), to (YYYY-MM-DD),
 *               sort (desc|asc), page, limit
 */
async function getTransactions(req, res, next) {
  try {
    const { search, type, from, to, sort = 'desc', page = 1, limit = 50 } = req.query;

    const filter = { userId: req.user._id };

    if (type && type !== 'all') {
      if (!['deposit', 'withdrawal'].includes(type)) {
        return next(new AppError('Invalid transaction type filter. Use "deposit" or "withdrawal".', 400));
      }
      filter.transactionType = type;
    }

    if (from || to) {
      const fromDate = parseDateBound(from, false);
      const toDate = parseDateBound(to, true);
      if (from && !fromDate) {
        return next(new AppError('Invalid "from" date format. Use YYYY-MM-DD.', 400));
      }
      if (to && !toDate) {
        return next(new AppError('Invalid "to" date format. Use YYYY-MM-DD.', 400));
      }
      if (fromDate && toDate && fromDate > toDate) {
        return next(new AppError('"From" date cannot be later than "To" date.', 400));
      }
      filter.transactionDate = {};
      if (fromDate) filter.transactionDate.$gte = fromDate;
      if (toDate) filter.transactionDate.$lte = toDate;
    }

    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ transactionId: regex }, { description: regex }];
    }

    const sortDir = sort === 'asc' ? 1 : -1;
    const safePage = Math.max(parseInt(page, 10) || 1, 1);
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
    const skip = (safePage - 1) * safeLimit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find(filter)
        .sort({ transactionDate: sortDir, _id: sortDir })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Transaction.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        transactions: transactions.map(serializeTransaction),
        pagination: {
          total: totalCount,
          page: safePage,
          limit: safeLimit,
          totalPages: Math.max(Math.ceil(totalCount / safeLimit), 1),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/transactions/:transactionId
 * Retrieve a single transaction owned by the authenticated user.
 */
async function getTransactionById(req, res, next) {
  try {
    const idParam = String(req.params.transactionId || '').trim();
    if (!idParam) {
      return next(new AppError('Transaction ID is required.', 400));
    }

    const query = {
      userId: req.user._id,
      $or: [{ transactionId: idParam }],
    };

    if (mongoose.isValidObjectId(idParam)) {
      query.$or.push({ _id: idParam });
    }

    const transaction = await Transaction.findOne(query).lean();
    if (!transaction) {
      return next(new AppError('Transaction not found or you do not have access to it.', 404));
    }

    res.status(200).json({
      success: true,
      data: {
        transaction: serializeTransaction(transaction),
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createDeposit,
  createWithdrawal,
  getTransactions,
  getTransactionById,
};
