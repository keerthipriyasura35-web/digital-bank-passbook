const PDFDocument = require('pdfkit');
const Transaction = require('../models/Transaction');
const { formatPaise, paiseToRupees } = require('../utils/money');
const { maskAccountNumber, escapeCsvCell } = require('../utils/helpers');

/**
 * Compute statement summary (opening balance, closing balance, totals, and transactions)
 * for a user within the requested [startDate, endDate] range.
 */
async function buildStatementData({ user, account, startDate, endDate }) {
  const rangeFilter = {
    userId: user._id,
    accountId: account._id,
    status: 'completed',
  };

  if (startDate || endDate) {
    rangeFilter.transactionDate = {};
    if (startDate) rangeFilter.transactionDate.$gte = startDate;
    if (endDate) rangeFilter.transactionDate.$lte = endDate;
  }

  // Opening balance = net sum of all completed transactions strictly BEFORE startDate
  let openingBalancePaise = 0;
  if (startDate) {
    const priorAgg = await Transaction.aggregate([
      {
        $match: {
          userId: user._id,
          accountId: account._id,
          status: 'completed',
          transactionDate: { $lt: startDate },
        },
      },
      {
        $group: {
          _id: '$transactionType',
          total: { $sum: '$amount' },
        },
      },
    ]);

    for (const row of priorAgg) {
      if (row._id === 'deposit') openingBalancePaise += row.total;
      if (row._id === 'withdrawal') openingBalancePaise -= row.total;
    }
    if (openingBalancePaise < 0) openingBalancePaise = 0;
  }

  const transactions = await Transaction.find(rangeFilter)
    .sort({ transactionDate: 1, _id: 1 })
    .lean();

  let totalDepositsPaise = 0;
  let totalWithdrawalsPaise = 0;

  for (const txn of transactions) {
    if (txn.transactionType === 'deposit') totalDepositsPaise += txn.amount;
    if (txn.transactionType === 'withdrawal') totalWithdrawalsPaise += txn.amount;
  }

  const closingBalancePaise = openingBalancePaise + totalDepositsPaise - totalWithdrawalsPaise;

  return {
    generatedAt: new Date(),
    accountHolderName: user.name,
    email: user.email,
    phone: user.phone,
    accountType: account.accountType,
    maskedAccountNumber: maskAccountNumber(account.accountNumber),
    startDate,
    endDate,
    openingBalancePaise,
    closingBalancePaise,
    totalDepositsPaise,
    totalWithdrawalsPaise,
    transactionCount: transactions.length,
    transactions,
  };
}

function formatDateShort(date) {
  if (!date) return 'Beginning';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Stream a professional PDF bank passbook statement directly to the HTTP response.
 * No temporary file is saved to disk.
 */
function streamPdfStatement(res, statementData) {
  const filename = `Digital-Bank-Statement-${Date.now()}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
  doc.pipe(res);

  const primaryBlue = '#0B2545';
  const accentBlue = '#1D4E89';
  const mutedText = '#5A6778';
  const borderGray = '#D9E1EA';
  const depositGreen = '#137A48';
  const withdrawRed = '#C0392B';

  // Header Banner
  doc.rect(40, 36, 515, 66).fill(primaryBlue);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20).text('Digital Bank Passbook', 56, 50);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#CBD5E1')
    .text('EDUCATIONAL BANKING SIMULATION  |  ACCOUNT STATEMENT', 56, 76);

  doc
    .fontSize(9)
    .fillColor('#FFFFFF')
    .text(`Generated: ${formatDateShort(statementData.generatedAt)}`, 390, 56, {
      width: 150,
      align: 'right',
    });

  // Account & Period Summary Box
  let y = 118;
  doc.rect(40, y, 515, 92).fillAndStroke('#F4F7FA', borderGray);

  doc.fillColor(primaryBlue).font('Helvetica-Bold').fontSize(10).text('ACCOUNT DETAILS', 54, y + 12);
  doc.font('Helvetica').fontSize(9).fillColor('#1E293B');
  doc.text(`Account Holder: ${statementData.accountHolderName}`, 54, y + 28);
  doc.text(`Account Number: ${statementData.maskedAccountNumber}`, 54, y + 43);
  doc.text(`Account Type: ${statementData.accountType}`, 54, y + 58);
  doc.text(`Email: ${statementData.email}`, 54, y + 73);

  doc.fillColor(primaryBlue).font('Helvetica-Bold').fontSize(10).text('STATEMENT SUMMARY', 310, y + 12);
  doc.font('Helvetica').fontSize(9).fillColor('#1E293B');
  doc.text(
    `Period: ${formatDateShort(statementData.startDate)} to ${formatDateShort(statementData.endDate || statementData.generatedAt)}`,
    310,
    y + 28
  );
  doc.text(`Opening Balance: ${formatPaise(statementData.openingBalancePaise, { pdfSafe: true })}`, 310, y + 43);
  doc
    .fillColor(depositGreen)
    .text(`Total Deposits: +${formatPaise(statementData.totalDepositsPaise, { pdfSafe: true })}`, 310, y + 58);
  doc
    .fillColor(withdrawRed)
    .text(`Total Withdrawals: -${formatPaise(statementData.totalWithdrawalsPaise, { pdfSafe: true })}`, 310, y + 73);

  y += 108;

  // Closing Balance Strip
  doc.rect(40, y, 515, 28).fillAndStroke('#E8F0F8', accentBlue);
  doc.fillColor(primaryBlue).font('Helvetica-Bold').fontSize(10);
  doc.text('CLOSING BALANCE', 54, y + 9);
  doc.text(formatPaise(statementData.closingBalancePaise, { pdfSafe: true }), 350, y + 9, {
    width: 190,
    align: 'right',
  });

  y += 42;

  // Table Headers
  const cols = [
    { label: 'Date', x: 42, width: 68, align: 'left' },
    { label: 'Transaction ID', x: 112, width: 102, align: 'left' },
    { label: 'Description', x: 216, width: 120, align: 'left' },
    { label: 'Type', x: 338, width: 55, align: 'left' },
    { label: 'Amount', x: 394, width: 78, align: 'right' },
    { label: 'Balance', x: 474, width: 78, align: 'right' },
  ];

  function drawTableHeader(topY) {
    doc.rect(40, topY, 515, 22).fill(primaryBlue);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
    for (const col of cols) {
      doc.text(col.label, col.x, topY + 7, { width: col.width, align: col.align });
    }
    return topY + 24;
  }

  y = drawTableHeader(y);

  if (statementData.transactions.length === 0) {
    doc.rect(40, y, 515, 36).stroke(borderGray);
    doc
      .fillColor(mutedText)
      .font('Helvetica')
      .fontSize(9.5)
      .text('No transactions found for the selected date range.', 40, y + 13, {
        width: 515,
        align: 'center',
      });
    y += 44;
  } else {
    statementData.transactions.forEach((txn, index) => {
      if (y > 755) {
        doc.addPage();
        y = 44;
        y = drawTableHeader(y);
      }

      if (index % 2 === 1) {
        doc.rect(40, y - 1, 515, 22).fill('#F8FAFC');
      }

      const isDeposit = txn.transactionType === 'deposit';
      const amtPrefix = isDeposit ? '+' : '-';

      doc.font('Helvetica').fontSize(8).fillColor('#1E293B');
      doc.text(formatDateShort(txn.transactionDate), cols[0].x, y + 5, { width: cols[0].width });
      doc.text(txn.transactionId, cols[1].x, y + 5, { width: cols[1].width });
      doc.text(txn.description, cols[2].x, y + 5, {
        width: cols[2].width,
        lineBreak: false,
        ellipsis: true,
      });

      doc
        .font('Helvetica-Bold')
        .fillColor(isDeposit ? depositGreen : withdrawRed)
        .text(isDeposit ? 'DEPOSIT' : 'WITHDRAW', cols[3].x, y + 5, { width: cols[3].width });

      doc.text(
        `${amtPrefix}${formatPaise(txn.amount, { pdfSafe: true })}`,
        cols[4].x,
        y + 5,
        { width: cols[4].width, align: 'right' }
      );

      doc
        .font('Helvetica')
        .fillColor('#0F172A')
        .text(formatPaise(txn.balanceAfterTransaction, { pdfSafe: true }), cols[5].x, y + 5, {
          width: cols[5].width,
          align: 'right',
        });

      doc
        .moveTo(40, y + 21)
        .lineTo(555, y + 21)
        .lineWidth(0.5)
        .strokeColor(borderGray)
        .stroke();

      y += 22;
    });
  }

  // Footer disclaimer on every page
  const pageRange = doc.bufferedPageRange();
  for (let i = pageRange.start; i < pageRange.start + pageRange.count; i += 1) {
    doc.switchToPage(i);
    doc
      .fillColor(mutedText)
      .font('Helvetica')
      .fontSize(7.5)
      .text(
        `Disclaimer: This statement is generated by Digital Bank Passbook (fictional academic simulation only). Page ${i + 1} of ${pageRange.count}`,
        40,
        792,
        { width: 515, align: 'center' }
      );
  }

  doc.end();
}

/**
 * Stream a CSV bank passbook statement directly to the HTTP response.
 */
function streamCsvStatement(res, statementData) {
  const filename = `Digital-Bank-Statement-${Date.now()}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  // Header metadata rows
  const lines = [
    ['Digital Bank Passbook - Account Statement (Educational Simulation)'].map(escapeCsvCell).join(','),
    ['Account Holder', statementData.accountHolderName].map(escapeCsvCell).join(','),
    ['Masked Account Number', statementData.maskedAccountNumber].map(escapeCsvCell).join(','),
    ['Account Type', statementData.accountType].map(escapeCsvCell).join(','),
    [
      'Statement Period',
      `${formatDateShort(statementData.startDate)} to ${formatDateShort(statementData.endDate || statementData.generatedAt)}`,
    ]
      .map(escapeCsvCell)
      .join(','),
    ['Opening Balance (INR)', paiseToRupees(statementData.openingBalancePaise).toFixed(2)]
      .map(escapeCsvCell)
      .join(','),
    ['Total Deposits (INR)', paiseToRupees(statementData.totalDepositsPaise).toFixed(2)]
      .map(escapeCsvCell)
      .join(','),
    ['Total Withdrawals (INR)', paiseToRupees(statementData.totalWithdrawalsPaise).toFixed(2)]
      .map(escapeCsvCell)
      .join(','),
    ['Closing Balance (INR)', paiseToRupees(statementData.closingBalancePaise).toFixed(2)]
      .map(escapeCsvCell)
      .join(','),
    '',
    [
      'Transaction ID',
      'Transaction Date',
      'Transaction Type',
      'Description',
      'Amount (INR)',
      'Status',
      'Balance After Transaction (INR)',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  // Stream metadata + header first
  res.write(`${lines.join('\r\n')}\r\n`);

  // Stream transaction rows one by one
  for (const txn of statementData.transactions) {
    const row = [
      txn.transactionId,
      new Date(txn.transactionDate).toISOString(),
      txn.transactionType.toUpperCase(),
      txn.description,
      paiseToRupees(txn.amount).toFixed(2),
      txn.status.toUpperCase(),
      paiseToRupees(txn.balanceAfterTransaction).toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',');
    res.write(`${row}\r\n`);
  }

  res.end();
}

module.exports = {
  buildStatementData,
  streamPdfStatement,
  streamCsvStatement,
};
