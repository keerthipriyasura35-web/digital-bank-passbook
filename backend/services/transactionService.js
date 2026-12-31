const mongoose = require('mongoose');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const { canUseTransactions } = require('../config/db');
const { generateTransactionId } = require('../utils/helpers');
const { formatPaise } = require('../utils/money');
const AppError = require('../utils/appError');

/**
 * Process a simulated deposit atomically.
 * Uses a MongoDB multi-document transaction when supported (replica set / Atlas),
 * otherwise falls back cleanly to an atomic `$inc` update with rollback compensation.
 */
async function processDeposit({ userId, amountPaise, description }) {
  if (amountPaise <= 0 || !Number.isInteger(amountPaise)) {
    throw new AppError('Deposit amount must be a positive value.', 400);
  }

  const now = new Date();
  const transactionId = generateTransactionId(now);

  if (canUseTransactions()) {
    const session = await mongoose.startSession();
    try {
      let createdTxn;
      let updatedAccount;

      await session.withTransaction(async () => {
        updatedAccount = await Account.findOneAndUpdate(
          { userId },
          { $inc: { balance: amountPaise } },
          { new: true, session }
        );

        if (!updatedAccount) {
          throw new AppError('Bank account not found for this user.', 404);
        }

        const [txn] = await Transaction.create(
          [
            {
              transactionId,
              userId,
              accountId: updatedAccount._id,
              transactionType: 'deposit',
              amount: amountPaise,
              description,
              transactionDate: now,
              balanceAfterTransaction: updatedAccount.balance,
              status: 'completed',
            },
          ],
          { session }
        );
        createdTxn = txn;
      });

      return { account: updatedAccount, transaction: createdTxn };
    } finally {
      await session.endSession();
    }
  }

  // Standalone MongoDB fallback: atomic balance increment + compensating rollback on failure
  const updatedAccount = await Account.findOneAndUpdate(
    { userId },
    { $inc: { balance: amountPaise } },
    { new: true }
  );

  if (!updatedAccount) {
    throw new AppError('Bank account not found for this user.', 404);
  }

  try {
    const transaction = await Transaction.create({
      transactionId,
      userId,
      accountId: updatedAccount._id,
      transactionType: 'deposit',
      amount: amountPaise,
      description,
      transactionDate: now,
      balanceAfterTransaction: updatedAccount.balance,
      status: 'completed',
    });

    return { account: updatedAccount, transaction };
  } catch (err) {
    // Compensate balance so account and ledger remain consistent
    await Account.updateOne({ _id: updatedAccount._id }, { $inc: { balance: -amountPaise } });
    throw err;
  }
}

/**
 * Process a simulated withdrawal atomically.
 * Checks sufficient balance INSIDE the atomic query predicate
 * (`balance: { $gte: amountPaise }`) to eliminate race conditions / double-spend.
 */
async function processWithdrawal({ userId, amountPaise, description }) {
  if (amountPaise <= 0 || !Number.isInteger(amountPaise)) {
    throw new AppError('Withdrawal amount must be a positive value.', 400);
  }

  const now = new Date();
  const transactionId = generateTransactionId(now);

  if (canUseTransactions()) {
    const session = await mongoose.startSession();
    try {
      let createdTxn;
      let updatedAccount;

      await session.withTransaction(async () => {
        const existingAccount = await Account.findOne({ userId }).session(session);
        if (!existingAccount) {
          throw new AppError('Bank account not found for this user.', 404);
        }

        updatedAccount = await Account.findOneAndUpdate(
          { userId, balance: { $gte: amountPaise } },
          { $inc: { balance: -amountPaise } },
          { new: true, session }
        );

        if (!updatedAccount) {
          throw new AppError(
            `Insufficient balance. Available balance is ${formatPaise(existingAccount.balance)}.`,
            400
          );
        }

        const [txn] = await Transaction.create(
          [
            {
              transactionId,
              userId,
              accountId: updatedAccount._id,
              transactionType: 'withdrawal',
              amount: amountPaise,
              description,
              transactionDate: now,
              balanceAfterTransaction: updatedAccount.balance,
              status: 'completed',
            },
          ],
          { session }
        );
        createdTxn = txn;
      });

      return { account: updatedAccount, transaction: createdTxn };
    } finally {
      await session.endSession();
    }
  }

  // Standalone MongoDB fallback: atomic conditional decrement
  const existingAccount = await Account.findOne({ userId });
  if (!existingAccount) {
    throw new AppError('Bank account not found for this user.', 404);
  }

  const updatedAccount = await Account.findOneAndUpdate(
    { userId, balance: { $gte: amountPaise } },
    { $inc: { balance: -amountPaise } },
    { new: true }
  );

  if (!updatedAccount) {
    throw new AppError(
      `Insufficient balance. Available balance is ${formatPaise(existingAccount.balance)}.`,
      400
    );
  }

  try {
    const transaction = await Transaction.create({
      transactionId,
      userId,
      accountId: updatedAccount._id,
      transactionType: 'withdrawal',
      amount: amountPaise,
      description,
      transactionDate: now,
      balanceAfterTransaction: updatedAccount.balance,
      status: 'completed',
    });

    return { account: updatedAccount, transaction };
  } catch (err) {
    // Compensate balance if creating the transaction record fails
    await Account.updateOne({ _id: updatedAccount._id }, { $inc: { balance: amountPaise } });
    throw err;
  }
}

module.exports = {
  processDeposit,
  processWithdrawal,
};
