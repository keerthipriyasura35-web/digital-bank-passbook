const AppError = require('../utils/appError');
const { rupeesToPaise } = require('../utils/money');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9]{10}$/;
const ALLOWED_ACCOUNT_TYPES = ['Savings Account', 'Student Savings Account', 'Current Account'];

function validateRegister(req, _res, next) {
  const { name, email, phone, password, confirmPassword, accountType } = req.body || {};
  const errors = [];

  if (!name || String(name).trim().length < 2) {
    errors.push('Full name must be at least 2 characters long.');
  } else if (String(name).trim().length > 80) {
    errors.push('Full name cannot exceed 80 characters.');
  }

  if (!email || !EMAIL_REGEX.test(String(email).trim())) {
    errors.push('Please enter a valid email address.');
  }

  if (!phone || !PHONE_REGEX.test(String(phone).trim())) {
    errors.push('Phone number must be exactly 10 digits.');
  }

  if (!password || String(password).length < 8) {
    errors.push('Password must be at least 8 characters long.');
  } else if (!/[A-Za-z]/.test(String(password)) || !/[0-9]/.test(String(password))) {
    errors.push('Password must contain at least one letter and one number.');
  }

  if (confirmPassword !== undefined && String(password) !== String(confirmPassword)) {
    errors.push('Password and confirm password do not match.');
  }

  if (accountType && !ALLOWED_ACCOUNT_TYPES.includes(accountType)) {
    errors.push('Invalid account type selected.');
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join(' '), 400, errors));
  }

  req.body.name = String(name).trim();
  req.body.email = String(email).trim().toLowerCase();
  req.body.phone = String(phone).trim();
  req.body.accountType = accountType || 'Savings Account';
  next();
}

function validateLogin(req, _res, next) {
  const { email, password } = req.body || {};
  const errors = [];

  if (!email || !EMAIL_REGEX.test(String(email).trim())) {
    errors.push('Please enter a valid email address.');
  }
  if (!password) {
    errors.push('Password is required.');
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join(' '), 400, errors));
  }

  req.body.email = String(email).trim().toLowerCase();
  next();
}

function validateProfileUpdate(req, _res, next) {
  const { name, phone, accountType } = req.body || {};
  const errors = [];

  if (name !== undefined) {
    if (String(name).trim().length < 2) {
      errors.push('Full name must be at least 2 characters long.');
    } else if (String(name).trim().length > 80) {
      errors.push('Full name cannot exceed 80 characters.');
    }
  }

  if (phone !== undefined && !PHONE_REGEX.test(String(phone).trim())) {
    errors.push('Phone number must be exactly 10 digits.');
  }

  if (accountType !== undefined && !ALLOWED_ACCOUNT_TYPES.includes(accountType)) {
    errors.push('Invalid account type selected.');
  }

  // Prevent users from attempting to inject sensitive fields like balance or email
  if (req.body.balance !== undefined || req.body.accountNumber !== undefined) {
    return next(
      new AppError('Account balance and account number cannot be modified directly.', 403)
    );
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join(' '), 400, errors));
  }

  next();
}

function validateTransactionInput(req, _res, next) {
  const { amount, description } = req.body || {};
  const errors = [];

  let amountPaise = null;
  try {
    amountPaise = rupeesToPaise(amount);
    // Sensible per-transaction simulation limit: INR 10,00,000 (10 lakh)
    if (amountPaise > 100000000) {
      errors.push('Simulated transaction amount cannot exceed ₹10,00,000.00 per entry.');
    }
  } catch (err) {
    errors.push(err.message);
  }

  const cleanDesc = description !== undefined ? String(description).trim() : '';
  if (!cleanDesc) {
    errors.push('Description or remarks is required.');
  } else if (cleanDesc.length < 3) {
    errors.push('Description must be at least 3 characters long.');
  } else if (cleanDesc.length > 160) {
    errors.push('Description cannot exceed 160 characters.');
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join(' '), 400, errors));
  }

  req.validatedTransaction = {
    amountPaise,
    description: cleanDesc,
  };
  next();
}

module.exports = {
  validateRegister,
  validateLogin,
  validateProfileUpdate,
  validateTransactionInput,
  ALLOWED_ACCOUNT_TYPES,
};
