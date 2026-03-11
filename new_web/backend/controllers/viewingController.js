const viewingService = require('../services/viewingService');

/**
 * POST /api/viewing/start
 */
async function startViewing(req, res, next) {
  try {
    const userId = req.user.userId;
    const { filmId } = req.body;

    if (!filmId) {
      return res.status(400).json({ error: 'filmId is required' });
    }

    const viewing = await viewingService.startViewing(userId, parseInt(filmId));
    res.status(201).json({ message: 'Viewing session started', viewing });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/viewing/:viewingId
 */
async function completeViewing(req, res, next) {
  try {
    const userId = req.user.userId;
    const viewingId = parseInt(req.params.viewingId);

    const viewing = await viewingService.completeViewing(viewingId, userId);
    res.json({ message: 'Viewing session completed', viewing });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/viewing/history
 */
async function getViewingHistory(req, res, next) {
  try {
    const userId = req.user.userId;
    const history = await viewingService.getViewingHistory(userId);
    res.json({ history });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  startViewing,
  completeViewing,
  getViewingHistory,
};
