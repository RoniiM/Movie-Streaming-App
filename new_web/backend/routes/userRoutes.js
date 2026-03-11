const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All user routes require authentication
router.use(authenticateToken);

const updateProfileValidation = [
  body('firstName').optional().trim().notEmpty(),
  body('lastName').optional().trim().notEmpty(),
  body('email').optional().isEmail().normalizeEmail(),
  body('countryCode').optional().isLength({ min: 2, max: 2 }),
];

router.get('/:userId', userController.getUserProfile);
router.put('/:userId', updateProfileValidation, userController.updateUserProfile);
router.get('/:userId/statistics', userController.getUserStatistics);
router.post('/:userId/disable', userController.disableAccount);
router.delete('/:userId', userController.deleteAccount);

module.exports = router;
