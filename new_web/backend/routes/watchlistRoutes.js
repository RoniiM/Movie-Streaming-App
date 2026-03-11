const express = require('express');
const watchlistController = require('../controllers/watchlistController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All watchlist routes require authentication
router.use(authenticateToken);

router.get('/', watchlistController.getWatchlist);
router.post('/', watchlistController.addToWatchlist);
router.delete('/:filmId', watchlistController.removeFromWatchlist);

module.exports = router;
