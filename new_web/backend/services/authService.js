const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../utils/db');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;
const SALT_ROUNDS = 10;

/**
 * Sign up a new user
 */
async function signUp(email, password, firstName, lastName, dateOfBirth, countryCode) {
  // Check if email already exists
  const existingUser = await db.query(
    'SELECT user_id FROM "USER" WHERE email = $1',
    [email]
  );

  if (existingUser.rows.length > 0) {
    throw { statusCode: 400, message: 'Email already registered' };
  }

  // Hash password for new users
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  // Insert new user
  const result = await db.query(
    `INSERT INTO "USER" (email, pass, first_name, last_name, dob, country_code, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'active')
     RETURNING user_id, email, first_name, last_name, dob, country_code, created_at, status`,
    [email, hashedPassword, firstName, lastName, dateOfBirth, countryCode]
  );

  const user = result.rows[0];

  // Create subscription for new user (30-day active subscription)
  await db.query(
    `INSERT INTO subscription (user_id, status, price, billing_period, start_date, end_date)
     VALUES ($1, 'active', 9.99, 'month', CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days')`,
    [user.user_id]
  );

  // Create default web device for new user
  await db.query(
    `INSERT INTO device (user_id, device_type)
     VALUES ($1, 'web')`,
    [user.user_id]
  );

  // Generate JWT token
  const token = jwt.sign(
    { userId: user.user_id, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  return { user, token };
}

/**
 * Check if email is a staff email
 */
function isStaffEmail(email) {
  return /@mubi\.[a-z]+\.net$/.test(email);
}

/**
 * Sign in - handles both regular users and staff
 */
async function signIn(email, password) {
  console.log('=== Login attempt ===');
  console.log('Email:', email);
  
  // Check if it's a staff email
  if (isStaffEmail(email)) {
    console.log('Staff email detected');
    return signInStaff(email, password);
  }
  
  // Regular user login
  console.log('Regular user email');
  
  // Get user by email
  const result = await db.query(
    'SELECT user_id, email, pass, first_name, last_name, dob, country_code, created_at, status FROM "USER" WHERE email = $1',
    [email]
  );

  console.log('User query result rows:', result.rows.length);
  
  if (result.rows.length === 0) {
    console.log('User not found');
    throw { statusCode: 401, message: 'Invalid email or password' };
  }

  const user = result.rows[0];
  console.log('User found:', user.user_id, user.email);

  // Check if account is disabled
  if (user.status === 'disabled') {
    throw { statusCode: 403, message: 'Account is disabled. Please contact support to reactivate your account.' };
  }

  // Check if user has active subscription
  const subscriptionResult = await db.query(
    'SELECT subscription_id, status, end_date, renew_on FROM subscription WHERE user_id = $1 ORDER BY start_date DESC LIMIT 1',
    [user.user_id]
  );

  console.log('Subscription query result:', subscriptionResult.rows);
  
  if (subscriptionResult.rows.length === 0) {
    console.log('No subscription found');
    throw { statusCode: 403, message: 'No subscription found. Please subscribe to continue.' };
  }

  const subscription = subscriptionResult.rows[0];
  const currentDate = new Date();
  const endDate = new Date(subscription.end_date);

  console.log('Subscription status:', subscription.status);
  console.log('Subscription end date:', subscription.end_date);
  console.log('Current date:', currentDate.toISOString().split('T')[0]);
  console.log('Is expired?', currentDate > endDate);

  // Check if subscription is active
  if (subscription.status !== 'active') {
    console.log('Subscription is not active, status:', subscription.status);
    throw { statusCode: 403, message: 'Your subscription is not active. Please update your payment or subscribe to continue.' };
  }

  // Check if subscription has expired
  if (currentDate > endDate) {
    console.log('Subscription has expired');
    
    // Automatically update status to 'canceled' if expired
    await db.query(
      'UPDATE subscription SET status = $1 WHERE subscription_id = $2',
      ['canceled', subscription.subscription_id]
    );
    
    throw { statusCode: 403, message: 'Your subscription has expired. Please renew your subscription to continue.' };
  }
  
  console.log('Active subscription confirmed');

  // Verify password - handle both hashed and plain text (for compatibility)
  let passwordValid = false;
  
  console.log('Debug - Stored password:', user.pass);
  console.log('Debug - Input password:', password);
  console.log('Debug - Starts with $2b$ or $2a$?', user.pass.startsWith('$2b$') || user.pass.startsWith('$2a$'));
  
  if (user.pass.startsWith('$2b$') || user.pass.startsWith('$2a$')) {
    // Hashed password
    passwordValid = await bcrypt.compare(password, user.pass);
    console.log('Debug - Hashed password comparison result:', passwordValid);
  } else {
    // Plain text password (legacy compatibility)
    passwordValid = password === user.pass;
    console.log('Debug - Plain text comparison result:', passwordValid);
  }

  if (!passwordValid) {
    throw { statusCode: 401, message: 'Invalid email or password' };
  }

  // Generate JWT token
  const token = jwt.sign(
    { userId: user.user_id, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  // Remove password from response
  delete user.pass;

  return { user, token };
}

/**
 * Sign in staff member
 */
async function signInStaff(email, password) {
  console.log('=== Staff Login ===');
  
  // Get staff info from staff table
  const staffResult = await db.query(
    'SELECT staff_id, department_id, name, email, role_title FROM staff WHERE email = $1',
    [email]
  );

  if (staffResult.rows.length === 0) {
    console.log('Staff member not found in staff table');
    throw { statusCode: 401, message: 'Invalid email or password' };
  }

  const staff = staffResult.rows[0];
  console.log('Staff found:', staff.staff_id, staff.name);

  // Get department info
  const deptResult = await db.query(
    'SELECT name FROM department WHERE department_id = $1',
    [staff.department_id]
  );

  const departmentName = deptResult.rows[0]?.name || 'Unknown';

  // Extract username from email and verify password
  const username = email.split('@')[0].replace('.', '_');
  const expectedPassword = `${username}123`;

  console.log('Expected password:', expectedPassword);
  console.log('Provided password:', password);

  if (password !== expectedPassword) {
    console.log('Password mismatch');
    throw { statusCode: 401, message: 'Invalid email or password' };
  }

  // Generate JWT token with staff info
  // NOTE: Include dbPassword for database-level authentication
  const token = jwt.sign(
    {
      staffId: staff.staff_id,
      email: staff.email,
      name: staff.name,
      department: departmentName,
      departmentId: staff.department_id,
      role: staff.role_title,
      isStaff: true,
      dbPassword: password, // Store for database authentication
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  console.log('Staff login successful (from authService.js)');

  // Return in same format but with staff data
  return {
    user: {
      staff_id: staff.staff_id,
      name: staff.name,
      email: staff.email,
      role_title: staff.role_title,
      department: departmentName,
      department_id: staff.department_id,
      isStaff: true,
    },
    token,
  };
}

/**
 * Get current user information
 */
async function getCurrentUser(userId) {
  const result = await db.query(
    'SELECT user_id, email, first_name, last_name, dob, country_code, created_at, status FROM "USER" WHERE user_id = $1',
    [userId]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  return result.rows[0];
}

module.exports = {
  signUp,
  signIn,
  getCurrentUser,
};
