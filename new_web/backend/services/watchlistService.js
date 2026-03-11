const db = require('../utils/db');
const { searchMovie, getPosterUrl } = require('../utils/tmdb');

/**
 * Get user's watchlist
 */
async function getWatchlist(userId) {
  const result = await db.query(
    `SELECT 
      w.film_id,
      w.added_at,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM watchlist w
    JOIN film f ON w.film_id = f.film_id
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    WHERE w.user_id = $1
    GROUP BY w.film_id, w.added_at, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating
    ORDER BY w.added_at DESC`,
    [userId]
  );

  // Enhance with TMDB data
  const watchlistWithData = await Promise.all(
    result.rows.map(async (item) => {
      const tmdbData = await searchMovie(item.title);
      
      return {
        ...item,
        avg_rating: parseFloat(item.avg_rating).toFixed(1),
        poster_url: tmdbData ? getPosterUrl(tmdbData.poster_path) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
      };
    })
  );

  return watchlistWithData;
}

/**
 * Add film to watchlist
 */
async function addToWatchlist(userId, filmId) {
  // Check if already in watchlist
  const existing = await db.query(
    'SELECT * FROM watchlist WHERE user_id = $1 AND film_id = $2',
    [userId, filmId]
  );

  if (existing.rows.length > 0) {
    throw { statusCode: 400, message: 'Film already in watchlist' };
  }

  // Check if film exists
  const filmExists = await db.query(
    'SELECT film_id FROM film WHERE film_id = $1',
    [filmId]
  );

  if (filmExists.rows.length === 0) {
    throw { statusCode: 404, message: 'Film not found' };
  }

  // Add to watchlist
  const result = await db.query(
    `INSERT INTO watchlist (user_id, film_id)
     VALUES ($1, $2)
     RETURNING user_id, film_id, added_at`,
    [userId, filmId]
  );

  return result.rows[0];
}

/**
 * Remove film from watchlist
 */
async function removeFromWatchlist(userId, filmId) {
  const result = await db.query(
    'DELETE FROM watchlist WHERE user_id = $1 AND film_id = $2 RETURNING *',
    [userId, filmId]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'Film not found in watchlist' };
  }

  return { message: 'Film removed from watchlist' };
}

module.exports = {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
};
