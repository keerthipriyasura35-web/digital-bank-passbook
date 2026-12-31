const express = require('express');
const {
  createDeposit,
  createWithdrawal,
  getTransactions,
  getTransactionById,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/authMiddleware');
const { validateTransactionInput } = require('../middleware/validateMiddleware');

const router = express.Router();

// All transaction routes require a valid JWT
router.use(protect);

router.get('/', getTransactions);
router.post('/deposit', validateTransactionInput, createDeposit);
router.post('/withdraw', validateTransactionInput, createWithdrawal);
router.get('/:transactionId', getTransactionById);

module.exports = router;
