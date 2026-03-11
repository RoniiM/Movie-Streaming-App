const express = require('express');
const { body } = require('express-validator');
const staffController = require('../controllers/staffController');
const reviewController = require('../controllers/reviewController');
const { authenticateStaff, requireDepartment } = require('../middleware/staffAuth');

const router = express.Router();

const loginValidation = [
  body('email').isEmail(),
  body('password').notEmpty(),
];

// Auth routes
router.post('/auth/login', (req, res, next) => {
  console.log('Staff login route hit!');
  console.log('Body:', req.body);
  next();
}, loginValidation, staffController.staffLogin);
router.post('/auth/logout', staffController.staffLogout);
router.get('/auth/me', authenticateStaff, staffController.getCurrentStaff);

// Dashboard routes (protected)
router.get('/dashboard', authenticateStaff, staffController.getDashboard);

// Review management routes (Content department only)
router.delete('/reviews/:reviewId', 
  authenticateStaff, 
  requireDepartment('Content'), 
  reviewController.deleteReviewByStaff
);

module.exports = router;
