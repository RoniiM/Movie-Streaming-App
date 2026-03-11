const db = require('../utils/db');

/**
 * Get all genres
 */
async function getAllGenres() {
  const result = await db.query(
    'SELECT genre_id, name FROM genre ORDER BY name ASC'
  );

  return result.rows;
}

module.exports = {
  getAllGenres,
};
