const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // One simulated passbook account per registered user
      index: true,
    },
    accountNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    accountType: {
      type: String,
      enum: ['Savings Account', 'Student Savings Account', 'Current Account'],
      default: 'Savings Account',
    },
    /**
     * Monetary balance stored as INTEGER PAISE (1 INR = 100 paise)
     * to prevent floating-point calculation errors.
     */
    balance: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Account balance cannot be negative.'],
      validate: {
        validator: Number.isInteger,
        message: 'Balance must be stored as integer paise.',
      },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

module.exports = mongoose.model('Account', accountSchema);
