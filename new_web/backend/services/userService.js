const db = require('../utils/db');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;

/**
 * Get user profile by ID
 */
async function getUserProfile(userId) {
  const result = await db.query(
    `SELECT user_id, email, first_name, last_name, dob, country_code, created_at, status
     FROM "USER" WHERE user_id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  return result.rows[0];
}

/**
 * Update user profile
 */
async function updateUserProfile(userId, updates) {
  const { firstName, lastName, email, countryCode } = updates;
  
  const result = await db.query(
    `UPDATE "USER" 
     SET first_name = COALESCE($1, first_name),
         last_name = COALESCE($2, last_name),
         email = COALESCE($3, email),
         country_code = COALESCE($4, country_code)
     WHERE user_id = $5
     RETURNING user_id, email, first_name, last_name, dob, country_code, created_at, status`,
    [firstName, lastName, email, countryCode, userId]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  return result.rows[0];
}

/**
 * Get user statistics
 */
async function getUserStatistics(userId) {
  // Get total reviews
  const reviewsResult = await db.query(
    'SELECT COUNT(*) as total_reviews FROM review WHERE user_id = $1',
    [userId]
  );

  // Get total viewings
  const viewingsResult = await db.query(
    'SELECT COUNT(*) as total_viewings FROM viewing WHERE user_id = $1 AND completed_at IS NOT NULL',
    [userId]
  );

  // Get total watchlist items
  const watchlistResult = await db.query(
    'SELECT COUNT(*) as total_watchlist FROM watchlist WHERE user_id = $1',
    [userId]
  );

  // Get total watch time
  const watchTimeResult = await db.query(
    `SELECT SUM(EXTRACT(EPOCH FROM (completed_at - started_at))/3600) as total_hours
     FROM viewing WHERE user_id = $1 AND completed_at IS NOT NULL`,
    [userId]
  );

  return {
    total_reviews: parseInt(reviewsResult.rows[0].total_reviews),
    total_viewings: parseInt(viewingsResult.rows[0].total_viewings),
    total_watchlist: parseInt(watchlistResult.rows[0].total_watchlist),
    total_watch_hours: watchTimeResult.rows[0].total_hours 
      ? parseFloat(watchTimeResult.rows[0].total_hours).toFixed(1) 
      : 0,
  };
}

/**
 * Disable user account
 */
async function disableAccount(userId) {
  const result = await db.query(
    `UPDATE "USER" SET status = 'disabled' WHERE user_id = $1 RETURNING user_id, email, status`,
    [userId]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  return { message: 'Account disabled successfully', user: result.rows[0] };
}

/**
 * Delete user account and all related data
 */
async function deleteAccount(userId) {
  // Delete in order to respect foreign key constraints
  // 1. Delete reviews
  await db.query('DELETE FROM review WHERE user_id = $1', [userId]);
  
  // 2. Delete watchlist
  await db.query('DELETE FROM watchlist WHERE user_id = $1', [userId]);
  
  // 3. Delete viewing history
  await db.query('DELETE FROM viewing WHERE user_id = $1', [userId]);
  
  // 4. Delete devices
  await db.query('DELETE FROM device WHERE user_id = $1', [userId]);
  
  // 5. Delete subscriptions
  await db.query('DELETE FROM subscription WHERE user_id = $1', [userId]);
  
  // 6. Finally, delete the user
  const result = await db.query('DELETE FROM "USER" WHERE user_id = $1 RETURNING email', [userId]);

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  return { message: 'Account deleted successfully', email: result.rows[0].email };
}

module.exports = {
  getUserProfile,
  updateUserProfile,
  getUserStatistics,
  disableAccount,
  deleteAccount,
};
