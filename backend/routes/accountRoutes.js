const express = require('express');
const {
  getAccountDetails,
  getAccountBalance,
  updateProfile,
  uploadAvatarHandler,
  deleteAvatarHandler,
} = require('../controllers/accountController');
const { protect } = require('../middleware/authMiddleware');
const { validateProfileUpdate } = require('../middleware/validateMiddleware');
const { uploadAvatar } = require('../middleware/uploadMiddleware');

const router = express.Router();

// All account routes require a valid JWT
router.use(protect);

router.get('/me', getAccountDetails);
router.get('/balance', getAccountBalance);
router.put('/profile', validateProfileUpdate, updateProfile);
router.post('/avatar', uploadAvatar.single('avatar'), uploadAvatarHandler);
router.delete('/avatar', deleteAvatarHandler);

module.exports = router;
