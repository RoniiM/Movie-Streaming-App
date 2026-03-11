const { validationResult } = require('express-validator');
const authService = require('../services/authService');
const db = require('../utils/db');

/**
 * POST /api/auth/signup
 */
async function signup(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, firstName, lastName, dateOfBirth, country } = req.body;

    const result = await authService.signUp(
      email,
      password,
      firstName,
      lastName,
      dateOfBirth,
      country
    );

    res.status(201).json({
      message: 'User created successfully',
      user: result.user,
      token: result.token,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    const result = await authService.signIn(email, password);

    res.json({
      message: 'Login successful',
      user: result.user,
      token: result.token,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 */
async function logout(req, res) {
  // With JWT, logout is handled client-side by removing the token
  res.json({ message: 'Logout successful' });
}

/**
 * GET /api/auth/me
 */
async function getCurrentUser(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user.userId);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/countries
 * Public endpoint to get all countries for signup form
 */
async function getCountries(req, res, next) {
  try {
    const result = await db.query('SELECT country_code, name FROM country ORDER BY name ASC');
    res.json({ countries: result.rows });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  signup,
  login,
  logout,
  getCurrentUser,
  getCountries,
};
