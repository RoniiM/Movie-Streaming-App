const filmService = require('../services/filmService');

/**
 * GET /api/films
 */
async function getAllFilms(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const isStaff = req.user.isStaff || false;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const genre = req.query.genre || null;
    const year = req.query.year || null;
    const search = req.query.search || null;
    const sortBy = req.query.sortBy || 'title';

    const result = await filmService.getAllFilms(userId, page, limit, genre, year, search, sortBy, isStaff);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/homepage
 */
async function getHomepageFilms(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const isStaff = req.user.isStaff || false;
    const limit = parseInt(req.query.limit) || 12;

    const films = await filmService.getHomepageFilms(userId, limit, isStaff);
    res.json({ films });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/:filmId
 */
async function getFilmById(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const isStaff = req.user.isStaff || false;
    const filmId = parseInt(req.params.filmId);

    const film = await filmService.getFilmById(filmId, userId, isStaff);
    res.json({ film });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/search
 */
async function searchFilms(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const searchTerm = req.query.q || '';
    const limit = parseInt(req.query.limit) || 20;

    if (!searchTerm) {
      return res.status(400).json({ error: 'Search term required' });
    }

    const result = await filmService.searchFilms(userId, searchTerm, limit);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/recently-added
 */
async function getRecentlyAdded(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const isStaff = req.user.isStaff || false;
    const limit = parseInt(req.query.limit) || 12;

    const films = await filmService.getRecentlyAdded(userId, limit, isStaff);
    res.json({ films });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/top-rated
 */
async function getTopRated(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const isStaff = req.user.isStaff || false;
    const limit = parseInt(req.query.limit) || 12;

    const films = await filmService.getTopRated(userId, limit, isStaff);
    res.json({ films });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/trending
 */
async function getTrending(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const isStaff = req.user.isStaff || false;
    const limit = parseInt(req.query.limit) || 12;

    const films = await filmService.getTrending(userId, limit, isStaff);
    res.json({ films });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/continue-watching
 */
async function getContinueWatching(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const limit = parseInt(req.query.limit) || 12;

    const films = await filmService.getContinueWatching(userId, limit);
    res.json({ films });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/films/genre/:genreName
 */
async function getFilmsByGenre(req, res, next) {
  try {
    const userId = req.user.userId || req.user.staffId;
    const isStaff = req.user.isStaff || false;
    const genreName = req.params.genreName;
    const limit = parseInt(req.query.limit) || 12;

    const films = await filmService.getFilmsByGenre(userId, genreName, limit, isStaff);
    res.json({ films });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllFilms,
  getHomepageFilms,
  getFilmById,
  searchFilms,
  getRecentlyAdded,
  getTopRated,
  getTrending,
  getContinueWatching,
  getFilmsByGenre,
};
