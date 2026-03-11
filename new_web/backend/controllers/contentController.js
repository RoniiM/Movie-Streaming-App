const { validationResult } = require('express-validator');
const contentService = require('../services/contentService');

/**
 * GET /api/content/films
 * Uses staff-specific database connection from req.staffDb
 */
async function getAllFilms(req, res, next) {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;

    const result = await contentService.getAllFilmsForManagement(req.staffDb, page, limit);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/content/films
 * Uses staff-specific database connection from req.staffDb
 */
async function addFilm(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const film = await contentService.addFilm(req.staffDb, req.body);
    res.status(201).json({ message: 'Film added successfully', film });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/content/films/:filmId
 * Uses staff-specific database connection from req.staffDb
 */
async function updateFilm(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const filmId = parseInt(req.params.filmId);
    const film = await contentService.updateFilm(req.staffDb, filmId, req.body);
    res.json({ message: 'Film updated successfully', film });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/content/films/:filmId
 * Uses staff-specific database connection from req.staffDb
 */
async function deleteFilm(req, res, next) {
  try {
    const filmId = parseInt(req.params.filmId);
    const result = await contentService.deleteFilm(req.staffDb, filmId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/content/genres
 * Uses staff-specific database connection from req.staffDb
 */
async function getAllGenres(req, res, next) {
  try {
    const genres = await contentService.getAllGenres(req.staffDb);
    res.json({ genres });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/content/countries
 * Uses staff-specific database connection from req.staffDb
 */
async function getAllCountries(req, res, next) {
  try {
    const countries = await contentService.getAllCountries(req.staffDb);
    res.json({ countries });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/content/films/:filmId/restrictions
 * Uses staff-specific database connection from req.staffDb
 */
async function getFilmRestrictions(req, res, next) {
  try {
    const filmId = parseInt(req.params.filmId);
    const restrictions = await contentService.getFilmRestrictions(req.staffDb, filmId);
    res.json({ restrictions });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/content/films/:filmId/poster-options
 * Get available poster options from TMDB
 */
async function getPosterOptions(req, res, next) {
  try {
    const filmId = parseInt(req.params.filmId);
    const options = await contentService.getPosterOptions(req.staffDb, filmId);
    res.json(options);
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/content/films/:filmId/poster-selection
 * Save selected poster/backdrop for a film
 */
async function savePosterSelection(req, res, next) {
  try {
    const filmId = parseInt(req.params.filmId);
    const { posterPath, backdropPath } = req.body;
    const result = await contentService.savePosterSelection(req.staffDb, filmId, posterPath, backdropPath);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllFilms,
  addFilm,
  updateFilm,
  deleteFilm,
  getAllGenres,
  getAllCountries,
  getFilmRestrictions,
  getPosterOptions,
  savePosterSelection,
};
