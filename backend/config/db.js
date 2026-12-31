const dns = require('dns');
const mongoose = require('mongoose');
const { logError } = require('../utils/logger');

let supportsTransactions = false;

/**
 * Connect to MongoDB using Mongoose and detect whether the deployment
 * supports multi-document ACID transactions (replica sets / Atlas / mongos).
 */
async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/digital_bank_passbook';

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 8000,
    });
  } catch (err) {
    // Some Windows networks / routers refuse Node.js SRV DNS lookups for mongodb+srv://
    if (mongoUri.startsWith('mongodb+srv://') && String(err.message).includes('querySrv')) {
      console.warn('[DB] Default DNS refused SRV lookup; retrying with public DNS (8.8.8.8, 1.1.1.1)...');
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 8000,
      });
    } else if (String(err.message).includes('ECONNREFUSED')) {
      const hint = [
        `Could not connect to MongoDB at ${mongoUri}.`,
        'Fix (choose one):',
        '  1. Install & start official MongoDB Community Server (https://www.mongodb.com/try/download/community)',
        '     or run in PowerShell: winget install MongoDB.Server',
        '  2. OR create a free MongoDB Atlas cluster and paste your URI into backend/.env as MONGO_URI=mongodb+srv://...',
      ].join('\n');
      throw new Error(hint);
    } else {
      throw err;
    }
  }

  mongoose.connection.on('error', (err) => {
    logError('MongoDB runtime connection error', { reason: err.message });
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });

  // Detect replica set support for multi-document transactions
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  console.log(
    `[DB] Connected to MongoDB (${mongoose.connection.name}) | Transactions supported: ${
      supportsTransactions ? 'Yes' : 'No (using atomic conditional updates)'
    }`
  );

  return mongoose.connection;
}

async function closeDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

function canUseTransactions() {
  return supportsTransactions;
}

module.exports = {
  connectDB,
  closeDB,
  canUseTransactions,
};
