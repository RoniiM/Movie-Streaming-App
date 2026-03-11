const express = require('express');
const { body } = require('express-validator');
const reviewController = require('../controllers/reviewController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All review routes require authentication
router.use(authenticateToken);

const reviewValidation = [
  body('rating').isInt({ min: 1, max: 5 }),
  body('reviewText').optional().trim(),
];

router.post('/films/:filmId/reviews', reviewValidation, reviewController.createReview);
router.get('/films/:filmId/reviews', reviewController.getFilmReviews);
router.put('/reviews/:reviewId', reviewValidation, reviewController.updateReview);
router.delete('/reviews/:reviewId', reviewController.deleteReview);
router.get('/reviews/user/:userId', reviewController.getUserReviews);

module.exports = router;
