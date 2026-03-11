const express = require('express');
const { body } = require('express-validator');
const contentController = require('../controllers/contentController');
const { authenticateStaff, requireDepartment } = require('../middleware/staffAuth');

const router = express.Router();

// All content routes require Content department authentication
router.use(authenticateStaff);
router.use(requireDepartment('Content'));

const filmValidation = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('releaseYear').isInt({ min: 1800, max: 2100 }).withMessage('Invalid release year'),
  body('runtimeMin').isInt({ min: 1 }).withMessage('Runtime must be positive'),
  body('synopsis').trim().notEmpty().withMessage('Synopsis is required'),
  body('ageRating').optional().trim(),
  body('genreIds').isArray().withMessage('Genre IDs must be an array'),
];

router.get('/films', contentController.getAllFilms);
router.post('/films', filmValidation, contentController.addFilm);
router.put('/films/:filmId', filmValidation, contentController.updateFilm);
router.delete('/films/:filmId', contentController.deleteFilm);
router.get('/films/:filmId/restrictions', contentController.getFilmRestrictions);
router.get('/films/:filmId/poster-options', contentController.getPosterOptions);
router.put('/films/:filmId/poster-selection', contentController.savePosterSelection);
router.get('/genres', contentController.getAllGenres);
router.get('/countries', contentController.getAllCountries);

module.exports = router;
