const Account = require('../models/Account');
const AppError = require('../utils/appError');
const { parseDateBound } = require('../utils/helpers');
const { paiseToRupees } = require('../utils/money');
const {
  buildStatementData,
  streamPdfStatement,
  streamCsvStatement,
} = require('../services/statementService');
const { recordActivity } = require('../services/activityLogService');
const { serializeTransaction } = require('./accountController');

async function resolveStatementContext(req) {
  const from = req.body?.from || req.query?.from || '';
  const to = req.body?.to || req.query?.to || '';

  const startDate = parseDateBound(from, false);
  const endDate = parseDateBound(to, true);

  if (from && !startDate) {
    throw new AppError('Invalid start date. Use YYYY-MM-DD format.', 400);
  }
  if (to && !endDate) {
    throw new AppError('Invalid end date. Use YYYY-MM-DD format.', 400);
  }
  if (startDate && endDate && startDate > endDate) {
    throw new AppError('Start date cannot be later than end date.', 400);
  }

  const account = await Account.findOne({ userId: req.user._id });
  if (!account) {
    throw new AppError('Bank account not found for this user.', 404);
  }

  const statementData = await buildStatementData({
    user: req.user,
    account,
    startDate,
    endDate,
  });

  return { statementData, from, to };
}

/**
 * POST /api/statements/generate
 * Generates a JSON statement preview, or streams a PDF/CSV directly when format is pdf|csv.
 */
async function generateStatement(req, res, next) {
  try {
    const format = String(req.body?.format || 'preview').toLowerCase();
    if (!['preview', 'pdf', 'csv'].includes(format)) {
      return next(new AppError('Invalid statement format. Use "preview", "pdf", or "csv".', 400));
    }

    const { statementData, from, to } = await resolveStatementContext(req);
    const periodLabel = `${from || 'Beginning'} to ${to || 'Today'}`;

    if (format === 'pdf') {
      recordActivity({
        userId: req.user._id,
        activityType: 'STATEMENT_PDF',
        description: `Downloaded PDF statement (${periodLabel})`,
      });
      return streamPdfStatement(res, statementData);
    }

    if (format === 'csv') {
      recordActivity({
        userId: req.user._id,
        activityType: 'STATEMENT_CSV',
        description: `Downloaded CSV statement (${periodLabel})`,
      });
      return streamCsvStatement(res, statementData);
    }

    res.status(200).json({
      success: true,
      data: {
        accountHolderName: statementData.accountHolderName,
        maskedAccountNumber: statementData.maskedAccountNumber,
        accountType: statementData.accountType,
        startDate: statementData.startDate,
        endDate: statementData.endDate,
        openingBalance: paiseToRupees(statementData.openingBalancePaise),
        totalDeposits: paiseToRupees(statementData.totalDepositsPaise),
        totalWithdrawals: paiseToRupees(statementData.totalWithdrawalsPaise),
        closingBalance: paiseToRupees(statementData.closingBalancePaise),
        transactionCount: statementData.transactionCount,
        transactions: statementData.transactions.map(serializeTransaction),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/statements/pdf?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
async function downloadPdfStatement(req, res, next) {
  try {
    const { statementData, from, to } = await resolveStatementContext(req);
    recordActivity({
      userId: req.user._id,
      activityType: 'STATEMENT_PDF',
      description: `Downloaded PDF statement (${from || 'Beginning'} to ${to || 'Today'})`,
    });
    streamPdfStatement(res, statementData);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/statements/csv?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
async function downloadCsvStatement(req, res, next) {
  try {
    const { statementData, from, to } = await resolveStatementContext(req);
    recordActivity({
      userId: req.user._id,
      activityType: 'STATEMENT_CSV',
      description: `Downloaded CSV statement (${from || 'Beginning'} to ${to || 'Today'})`,
    });
    streamCsvStatement(res, statementData);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  generateStatement,
  downloadPdfStatement,
  downloadCsvStatement,
};
