const watchlistService = require('../services/watchlistService');

/**
 * GET /api/watchlist
 */
async function getWatchlist(req, res, next) {
  try {
    const userId = req.user.userId;
    const watchlist = await watchlistService.getWatchlist(userId);
    res.json({ watchlist });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/watchlist
 */
async function addToWatchlist(req, res, next) {
  try {
    const userId = req.user.userId;
    const { filmId } = req.body;

    if (!filmId) {
      return res.status(400).json({ error: 'filmId is required' });
    }

    const result = await watchlistService.addToWatchlist(userId, parseInt(filmId));
    res.status(201).json({ message: 'Film added to watchlist', data: result });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/watchlist/:filmId
 */
async function removeFromWatchlist(req, res, next) {
  try {
    const userId = req.user.userId;
    const filmId = parseInt(req.params.filmId);

    const result = await watchlistService.removeFromWatchlist(userId, filmId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
};
