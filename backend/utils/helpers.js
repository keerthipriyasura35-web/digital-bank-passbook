const crypto = require('crypto');

/**
 * Generate a unique 12-digit fictional account number starting with "5001".
 */
function generateAccountNumber() {
  const randomDigits = crypto.randomInt(10000000, 99999999).toString();
  return `5001${randomDigits}`;
}

/**
 * Generate a unique transaction reference ID, e.g. "TXN20261222-A3F9C1D2".
 */
function generateTransactionId(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TXN${yyyy}${mm}${dd}-${suffix}`;
}

/**
 * Mask an account number so only the last 4 digits are visible.
 * Example: "500148291034" -> "XXXX-XXXX-1034"
 */
function maskAccountNumber(accountNumber) {
  const str = String(accountNumber || '');
  if (str.length <= 4) return str;
  const lastFour = str.slice(-4);
  return `XXXX-XXXX-${lastFour}`;
}

/**
 * Safely escape a value for CSV output (prevents formula injection too).
 */
function escapeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  // Mitigate CSV formula injection in spreadsheet apps
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Parse a YYYY-MM-DD date string into a start-of-day or end-of-day Date (local time).
 */
function parseDateBound(dateStr, endOfDay = false) {
  if (!dateStr) return null;
  const parsed = new Date(`${dateStr}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

module.exports = {
  generateAccountNumber,
  generateTransactionId,
  maskAccountNumber,
  escapeCsvCell,
  parseDateBound,
};
