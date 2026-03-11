const db = require('../utils/db');

/**
 * Create a new review
 */
async function createReview(userId, filmId, rating, reviewText) {
  // Check if user already reviewed this film
  const existingReview = await db.query(
    'SELECT review_id FROM review WHERE user_id = $1 AND film_id = $2',
    [userId, filmId]
  );

  if (existingReview.rows.length > 0) {
    throw { statusCode: 400, message: 'You have already reviewed this film' };
  }

  // Insert review
  const result = await db.query(
    `INSERT INTO review (user_id, film_id, rating, review_text)
     VALUES ($1, $2, $3, $4)
     RETURNING review_id, user_id, film_id, rating, review_text, created_at`,
    [userId, filmId, rating, reviewText]
  );

  return result.rows[0];
}

/**
 * Get all reviews for a film
 */
async function getFilmReviews(filmId) {
  const result = await db.query(
    `SELECT 
      r.review_id,
      r.user_id,
      r.rating,
      r.review_text,
      r.created_at,
      u.first_name,
      u.last_name,
      u.email
    FROM review r
    JOIN "USER" u ON r.user_id = u.user_id
    WHERE r.film_id = $1
    ORDER BY r.created_at DESC`,
    [filmId]
  );

  return result.rows;
}

/**
 * Update a review
 */
async function updateReview(reviewId, userId, rating, reviewText) {
  // Verify review belongs to user
  const existingReview = await db.query(
    'SELECT review_id FROM review WHERE review_id = $1 AND user_id = $2',
    [reviewId, userId]
  );

  if (existingReview.rows.length === 0) {
    throw { statusCode: 404, message: 'Review not found or unauthorized' };
  }

  // Update review
  const result = await db.query(
    `UPDATE review 
     SET rating = $1, review_text = $2
     WHERE review_id = $3 AND user_id = $4
     RETURNING review_id, user_id, film_id, rating, review_text, created_at`,
    [rating, reviewText, reviewId, userId]
  );

  return result.rows[0];
}

/**
 * Delete a review
 */
async function deleteReview(reviewId, userId) {
  // Verify review belongs to user
  const existingReview = await db.query(
    'SELECT review_id FROM review WHERE review_id = $1 AND user_id = $2',
    [reviewId, userId]
  );

  if (existingReview.rows.length === 0) {
    throw { statusCode: 404, message: 'Review not found or unauthorized' };
  }

  await db.query('DELETE FROM review WHERE review_id = $1', [reviewId]);
  
  return { message: 'Review deleted successfully' };
}

/**
 * Delete a review by staff (Content department)
 * No ownership check required
 * @param {Object} staffDb - Staff-specific database connection
 */
async function deleteReviewByStaff(staffDb, reviewId) {
  const dbConnection = staffDb || db;
  
  // Verify review exists
  const existingReview = await dbConnection.query(
    'SELECT review_id FROM review WHERE review_id = $1',
    [reviewId]
  );

  if (existingReview.rows.length === 0) {
    throw { statusCode: 404, message: 'Review not found' };
  }

  await dbConnection.query('DELETE FROM review WHERE review_id = $1', [reviewId]);
  
  return { message: 'Review deleted successfully by staff' };
}

/**
 * Get all reviews by a user
 */
async function getUserReviews(userId) {
  const result = await db.query(
    `SELECT 
      r.review_id,
      r.film_id,
      r.rating,
      r.review_text,
      r.created_at,
      f.title,
      f.release_year
    FROM review r
    JOIN film f ON r.film_id = f.film_id
    WHERE r.user_id = $1
    ORDER BY r.created_at DESC`,
    [userId]
  );

  return result.rows;
}

module.exports = {
  createReview,
  getFilmReviews,
  updateReview,
  deleteReview,
  deleteReviewByStaff,
  getUserReviews,
};
