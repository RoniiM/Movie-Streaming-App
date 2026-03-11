const express = require('express');
const filmController = require('../controllers/filmController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All film routes require authentication
router.use(authenticateToken);

router.get('/', filmController.getAllFilms);
router.get('/homepage', filmController.getHomepageFilms);
router.get('/recently-added', filmController.getRecentlyAdded);
router.get('/top-rated', filmController.getTopRated);
router.get('/trending', filmController.getTrending);
router.get('/continue-watching', filmController.getContinueWatching);
router.get('/genre/:genreName', filmController.getFilmsByGenre);
router.get('/search', filmController.searchFilms);
router.get('/:filmId', filmController.getFilmById);

module.exports = router;
