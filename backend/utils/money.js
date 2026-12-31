/**
 * Monetary utility helpers.
 *
 * All balances and transaction amounts are stored in MongoDB as integer PAISE
 * (1 Rupee = 100 paise) to avoid IEEE 754 floating-point rounding bugs such as
 * 0.1 + 0.2 = 0.30000000000000004.
 */

const AMOUNT_REGEX = /^\d+(\.\d{1,2})?$/;

/**
 * Convert a rupee input (number or string like "1250.50") to integer paise.
 * Throws an Error if the value is invalid, non-positive, or has > 2 decimals.
 */
function rupeesToPaise(input) {
  if (input === undefined || input === null || input === '') {
    throw new Error('Amount is required.');
  }

  const raw = String(input).trim();
  if (!AMOUNT_REGEX.test(raw)) {
    throw new Error('Amount must be a positive number with up to 2 decimal places.');
  }

  const [wholePart, decimalPart = ''] = raw.split('.');
  const paise = Number(wholePart) * 100 + Number(decimalPart.padEnd(2, '0'));

  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new Error('Amount must be greater than zero.');
  }

  return paise;
}

/**
 * Convert integer paise to a floating-point rupee number (for JSON display).
 */
function paiseToRupees(paise) {
  if (typeof paise !== 'number' || !Number.isFinite(paise)) return 0;
  return Number((paise / 100).toFixed(2));
}

/**
 * Format integer paise as Indian Rupee currency string (e.g. "INR 12,500.50" or "₹12,500.50").
 * Uses "INR " prefix for PDFKit compatibility since standard PDF fonts lack the ₹ glyph.
 */
function formatPaise(paise, { pdfSafe = false } = {}) {
  const rupees = paiseToRupees(paise);
  const formatted = rupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return pdfSafe ? `INR ${formatted}` : `₹${formatted}`;
}

module.exports = {
  rupeesToPaise,
  paiseToRupees,
  formatPaise,
};
