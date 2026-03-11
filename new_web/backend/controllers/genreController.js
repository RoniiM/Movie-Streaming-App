const genreService = require('../services/genreService');

/**
 * GET /api/genres
 */
async function getAllGenres(req, res, next) {
  try {
    const genres = await genreService.getAllGenres();
    res.json({ genres });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllGenres,
};
