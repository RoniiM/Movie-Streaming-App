const express = require('express');
const viewingController = require('../controllers/viewingController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All viewing routes require authentication
router.use(authenticateToken);

router.post('/start', viewingController.startViewing);
router.put('/:viewingId', viewingController.completeViewing);
router.get('/history', viewingController.getViewingHistory);

module.exports = router;
