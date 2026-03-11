const express = require('express');
const genreController = require('../controllers/genreController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, genreController.getAllGenres);

module.exports = router;
