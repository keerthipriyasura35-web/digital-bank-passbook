const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const backendEnv = path.join(__dirname, '..', '.env');
const rootEnv = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(backendEnv)) {
  dotenv.config({ path: backendEnv });
} else if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}

const { connectDB, closeDB } = require('../config/db');
const User = require('../models/User');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const { generateTransactionId } = require('./helpers');
const { recordActivity } = require('../services/activityLogService');

/**
 * Populate the database with one fictional demo account and realistic passbook history.
 * Safe to run multiple times (idempotent: skips if demo user already exists).
 *
 * Demo Login Credentials:
 *   Email:    aarav.demo@passbook.edu
 *   Password: Password123
 */
async function seed() {
  try {
    await connectDB(process.env.MONGO_URI);

    const demoEmail = 'aarav.demo@passbook.edu';
    const existing = await User.findOne({ email: demoEmail });
    if (existing) {
      console.log(`[Seed] Demo user "${demoEmail}" already exists. Skipping duplicate seed.`);
      return;
    }

    const user = await User.create({
      name: 'Aarav Sharma',
      email: demoEmail,
      phone: '9876543210',
      password: 'Password123', // Hashed automatically by User pre-save hook
    });

    const createdAt = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
    const account = await Account.create({
      userId: user._id,
      accountNumber: '500184920314',
      accountType: 'Student Savings Account',
      balance: 0,
      createdAt,
    });

    // Fictional chronological transactions (amounts in PAISE: 1 INR = 100 paise)
    const sampleEntries = [
      { daysAgo: 42, type: 'deposit', amount: 1500000, desc: 'Opening deposit - Scholarship grant' },
      { daysAgo: 35, type: 'deposit', amount: 500000, desc: 'Monthly allowance transfer' },
      { daysAgo: 30, type: 'withdrawal', amount: 245000, desc: 'Hostel mess fee payment' },
      { daysAgo: 25, type: 'withdrawal', amount: 129900, desc: 'Engineering textbooks & lab manual' },
      { daysAgo: 18, type: 'deposit', amount: 350000, desc: 'Freelance web design stipend' },
      { daysAgo: 12, type: 'withdrawal', amount: 85050, desc: 'Campus canteen & stationery' },
      { daysAgo: 7, type: 'withdrawal', amount: 149900, desc: 'Broadband & mobile recharge' },
      { daysAgo: 3, type: 'deposit', amount: 420000, desc: 'Internship mini-project reward' },
      { daysAgo: 1, type: 'withdrawal', amount: 65000, desc: 'Metro travel card top-up' },
    ];

    let runningBalance = 0;
    const docs = sampleEntries.map((entry) => {
      const date = new Date(Date.now() - entry.daysAgo * 24 * 60 * 60 * 1000);
      runningBalance =
        entry.type === 'deposit' ? runningBalance + entry.amount : runningBalance - entry.amount;

      return {
        transactionId: generateTransactionId(date),
        userId: user._id,
        accountId: account._id,
        transactionType: entry.type,
        amount: entry.amount,
        description: entry.desc,
        transactionDate: date,
        balanceAfterTransaction: runningBalance,
        status: 'completed',
      };
    });

    await Transaction.insertMany(docs);
    await Account.updateOne({ _id: account._id }, { balance: runningBalance });

    recordActivity({
      userId: user._id,
      activityType: 'SEED_INIT',
      description: 'Initialized demo student passbook with sample transactions',
    });

    console.log('==================================================');
    console.log('  Sample fictional account created successfully!');
    console.log(`  Email    : ${demoEmail}`);
    console.log('  Password : Password123');
    console.log(`  Account  : XXXX-XXXX-${account.accountNumber.slice(-4)}`);
    console.log(`  Balance  : INR ${(runningBalance / 100).toFixed(2)}`);
    console.log(`  Entries  : ${docs.length} transactions`);
    console.log('==================================================');
  } catch (err) {
    console.error('[Seed Error]', err.message);
    process.exitCode = 1;
  } finally {
    await closeDB();
  }
}

seed();
