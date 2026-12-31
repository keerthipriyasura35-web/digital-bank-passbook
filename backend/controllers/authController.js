const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Account = require('../models/Account');
const AppError = require('../utils/appError');
const { generateAccountNumber, maskAccountNumber } = require('../utils/helpers');
const { paiseToRupees } = require('../utils/money');
const { recordActivity } = require('../services/activityLogService');

function signToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('JWT secret is not configured on the server.', 500);
  }
  return jwt.sign({ userId: String(userId) }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  });
}

async function createUniqueAccountNumber() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateAccountNumber();
    const exists = await Account.exists({ accountNumber: candidate });
    if (!exists) return candidate;
  }
  throw new AppError('Could not generate a unique account number. Please try again.', 500);
}

/**
 * POST /api/auth/register
 * Register a new user, hash password (via Mongoose pre-save hook), and create a linked account.
 */
async function register(req, res, next) {
  try {
    const { name, email, phone, password, accountType } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return next(new AppError('This email address is already registered. Please log in.', 409));
    }

    const user = await User.create({ name, email, phone, password });

    let account;
    try {
      const accountNumber = await createUniqueAccountNumber();
      account = await Account.create({
        userId: user._id,
        accountNumber,
        accountType: accountType || 'Savings Account',
        balance: 0, // Always starts at ₹0.00 (0 paise)
      });
    } catch (accountErr) {
      // Avoid leaving an orphaned user if account creation fails
      await User.deleteOne({ _id: user._id });
      throw accountErr;
    }

    recordActivity({
      userId: user._id,
      activityType: 'REGISTER',
      description: `Registered account ${maskAccountNumber(account.accountNumber)}`,
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful! You can now log in to your Digital Bank Passbook.',
      data: {
        user: user.toSafeObject(),
        account: {
          accountNumber: maskAccountNumber(account.accountNumber),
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

/**
 * POST /api/auth/login
 * Verify user credentials and return a signed JWT token.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return next(new AppError('Invalid email address or password.', 401));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError('Invalid email address or password.', 401));
    }

    const account = await Account.findOne({ userId: user._id });
    if (!account) {
      return next(new AppError('No bank account is linked to this profile.', 404));
    }

    const token = signToken(user._id);

    recordActivity({
      userId: user._id,
      activityType: 'LOGIN',
      description: 'Logged in to Digital Bank Passbook portal',
    });

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      data: {
        user: user.toSafeObject(),
        account: {
          accountNumber: maskAccountNumber(account.accountNumber),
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

/**
 * GET /api/auth/me
 * Return the currently authenticated user's profile and masked account overview.
 */
async function getMe(req, res, next) {
  try {
    const account = await Account.findOne({ userId: req.user._id });
    if (!account) {
      return next(new AppError('Bank account not found for this user.', 404));
    }

    res.status(200).json({
      success: true,
      data: {
        user: req.user.toSafeObject(),
        account: {
          accountNumber: maskAccountNumber(account.accountNumber),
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

module.exports = {
  register,
  login,
  getMe,
};
