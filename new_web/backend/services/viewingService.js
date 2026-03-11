const db = require('../utils/db');
const { searchMovie, getPosterUrl } = require('../utils/tmdb');

/**
 * Start a viewing session
 */
async function startViewing(userId, filmId) {
  // Check if film exists
  const filmExists = await db.query(
    'SELECT film_id FROM film WHERE film_id = $1',
    [filmId]
  );

  if (filmExists.rows.length === 0) {
    throw { statusCode: 404, message: 'Film not found' };
  }

  // Remove film from watchlist if it exists
  await db.query(
    'DELETE FROM watchlist WHERE user_id = $1 AND film_id = $2',
    [userId, filmId]
  );

  // Get user's device (or create default web device)
  let deviceResult = await db.query(
    'SELECT device_id FROM device WHERE user_id = $1 LIMIT 1',
    [userId]
  );

  let deviceId = null;
  if (deviceResult.rows.length > 0) {
    deviceId = deviceResult.rows[0].device_id;
  }

  // Insert viewing record
  const result = await db.query(
    `INSERT INTO viewing (user_id, film_id, device_id, started_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
     RETURNING viewing_id, user_id, film_id, device_id, started_at, completed_at`,
    [userId, filmId, deviceId]
  );

  return result.rows[0];
}

/**
 * Complete a viewing session
 */
async function completeViewing(viewingId, userId) {
  // Verify viewing belongs to user
  const existingViewing = await db.query(
    'SELECT viewing_id FROM viewing WHERE viewing_id = $1 AND user_id = $2',
    [viewingId, userId]
  );

  if (existingViewing.rows.length === 0) {
    throw { statusCode: 404, message: 'Viewing session not found or unauthorized' };
  }

  // Update viewing with completion time
  const result = await db.query(
    `UPDATE viewing 
     SET completed_at = CURRENT_TIMESTAMP
     WHERE viewing_id = $1 AND user_id = $2
     RETURNING viewing_id, user_id, film_id, device_id, started_at, completed_at`,
    [viewingId, userId]
  );

  return result.rows[0];
}

/**
 * Get user's viewing history
 */
async function getViewingHistory(userId) {
  const result = await db.query(
    `SELECT 
      v.viewing_id,
      v.film_id,
      v.started_at,
      v.completed_at,
      f.title,
      f.release_year,
      f.runtime_min,
      d.device_type,
      EXTRACT(EPOCH FROM (v.completed_at - v.started_at))/60 as watch_duration_min
    FROM viewing v
    JOIN film f ON v.film_id = f.film_id
    LEFT JOIN device d ON v.device_id = d.device_id
    WHERE v.user_id = $1
    ORDER BY v.started_at DESC`,
    [userId]
  );

  // Enhance with TMDB data
  const historyWithData = await Promise.all(
    result.rows.map(async (item) => {
      const tmdbData = await searchMovie(item.title);
      
      return {
        ...item,
        poster_url: tmdbData ? getPosterUrl(tmdbData.poster_path) : null,
        watch_duration_min: item.watch_duration_min ? Math.round(item.watch_duration_min) : null,
      };
    })
  );

  return historyWithData;
}

module.exports = {
  startViewing,
  completeViewing,
  getViewingHistory,
};
