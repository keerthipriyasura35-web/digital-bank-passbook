const express = require('express');
const {
  generateStatement,
  downloadPdfStatement,
  downloadCsvStatement,
} = require('../controllers/statementController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// All statement routes require a valid JWT
router.use(protect);

router.post('/generate', generateStatement);
router.get('/pdf', downloadPdfStatement);
router.get('/csv', downloadCsvStatement);

module.exports = router;
