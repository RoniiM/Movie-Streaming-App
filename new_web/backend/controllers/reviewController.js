const { validationResult } = require('express-validator');
const reviewService = require('../services/reviewService');

/**
 * POST /api/films/:filmId/reviews
 */
async function createReview(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = req.user.userId;
    const filmId = parseInt(req.params.filmId);
    const { rating, reviewText } = req.body;

    const review = await reviewService.createReview(userId, filmId, rating, reviewText);
    res.status(201).json({ message: 'Review created successfully', review });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/:filmId/reviews
 */
async function getFilmReviews(req, res, next) {
  try {
    const filmId = parseInt(req.params.filmId);
    const reviews = await reviewService.getFilmReviews(filmId);
    res.json({ reviews });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/reviews/:reviewId
 */
async function updateReview(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = req.user.userId;
    const reviewId = parseInt(req.params.reviewId);
    const { rating, reviewText } = req.body;

    const review = await reviewService.updateReview(reviewId, userId, rating, reviewText);
    res.json({ message: 'Review updated successfully', review });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/reviews/:reviewId
 */
async function deleteReview(req, res, next) {
  try {
    const userId = req.user.userId;
    const reviewId = parseInt(req.params.reviewId);

    const result = await reviewService.deleteReview(reviewId, userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/reviews/user/:userId
 */
async function getUserReviews(req, res, next) {
  try {
    const userId = parseInt(req.params.userId);
    const reviews = await reviewService.getUserReviews(userId);
    res.json({ reviews });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/staff/reviews/:reviewId
 * Staff-only endpoint for deleting any review
 * Uses staff-specific database connection from req.staffDb
 */
async function deleteReviewByStaff(req, res, next) {
  try {
    const reviewId = parseInt(req.params.reviewId);
    const result = await reviewService.deleteReviewByStaff(req.staffDb, reviewId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createReview,
  getFilmReviews,
  updateReview,
  deleteReview,
  getUserReviews,
  deleteReviewByStaff,
};
