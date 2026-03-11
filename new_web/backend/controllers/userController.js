const { validationResult } = require('express-validator');
const userService = require('../services/userService');

/**
 * GET /api/users/:userId
 */
async function getUserProfile(req, res, next) {
  try {
    const userId = parseInt(req.params.userId);
    const user = await userService.getUserProfile(userId);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/users/:userId
 */
async function updateUserProfile(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = parseInt(req.params.userId);
    const requestUserId = req.user.userId;

    // Users can only update their own profile
    if (userId !== requestUserId) {
      return res.status(403).json({ error: 'Unauthorized to update this profile' });
    }

    const updates = req.body;
    const user = await userService.updateUserProfile(userId, updates);
    res.json({ message: 'Profile updated successfully', user });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/users/:userId/statistics
 */
async function getUserStatistics(req, res, next) {
  try {
    const userId = parseInt(req.params.userId);
    const statistics = await userService.getUserStatistics(userId);
    res.json({ statistics });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/users/:userId/disable
 */
async function disableAccount(req, res, next) {
  try {
    const userId = parseInt(req.params.userId);
    const requestUserId = req.user.userId;

    // Users can only disable their own account
    if (userId !== requestUserId) {
      return res.status(403).json({ error: 'Unauthorized to disable this account' });
    }

    const result = await userService.disableAccount(userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/users/:userId
 */
async function deleteAccount(req, res, next) {
  try {
    const userId = parseInt(req.params.userId);
    const requestUserId = req.user.userId;

    // Users can only delete their own account
    if (userId !== requestUserId) {
      return res.status(403).json({ error: 'Unauthorized to delete this account' });
    }

    const result = await userService.deleteAccount(userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getUserProfile,
  updateUserProfile,
  getUserStatistics,
  disableAccount,
  deleteAccount,
};
