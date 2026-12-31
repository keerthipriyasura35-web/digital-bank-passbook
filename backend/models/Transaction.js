const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true,
    },
    transactionType: {
      type: String,
      enum: ['deposit', 'withdrawal'],
      required: true,
      index: true,
    },
    /**
     * Stored in INTEGER PAISE (1 INR = 100 paise).
     */
    amount: {
      type: Number,
      required: true,
      min: [1, 'Transaction amount must be at least 1 paisa.'],
      validate: {
        validator: Number.isInteger,
        message: 'Transaction amount must be stored as integer paise.',
      },
    },
    description: {
      type: String,
      required: [true, 'Transaction description is required.'],
      trim: true,
      maxlength: [160, 'Description cannot exceed 160 characters.'],
    },
    transactionDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    /**
     * Account balance immediately after this transaction, in INTEGER PAISE.
     */
    balanceAfterTransaction: {
      type: Number,
      required: true,
      min: [0, 'Balance after transaction cannot be negative.'],
      validate: {
        validator: Number.isInteger,
        message: 'Balance after transaction must be stored as integer paise.',
      },
    },
    status: {
      type: String,
      enum: ['completed', 'failed'],
      default: 'completed',
    },
  },
  {
    versionKey: false,
  }
);

// Compound index for fast per-user chronological passbook queries
transactionSchema.index({ userId: 1, transactionDate: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
