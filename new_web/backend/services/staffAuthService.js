const jwt = require('jsonwebtoken');
const db = require('../utils/db');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Extract department from staff email
 * e.g., bia.cole@mubi.mk.net -> mk (marketing)
 */
function getDepartmentFromEmail(email) {
  const match = email.match(/@mubi\.([a-z]+)\.net$/);
  return match ? match[1] : null;
}

/**
 * Map department abbreviation to full name
 */
function getDepartmentName(abbr) {
  const mapping = {
    'hr': 'HR',
    'ct': 'Content',
    'da': 'Data & Analytics',
    'cs': 'Customer Service',
    'mk': 'Marketing',
    'fn': 'Finance',
  };
  return mapping[abbr] || abbr;
}

/**
 * Check if email is a staff email
 */
function isStaffEmail(email) {
  return /@mubi\.[a-z]+\.net$/.test(email);
}

/**
 * Staff sign in
 * Uses PostgreSQL database users for authentication
 */
async function staffSignIn(email, password) {
  console.log('=== Staff Login Attempt ===');
  console.log('Email:', email);

  // Verify it's a staff email
  if (!isStaffEmail(email)) {
    throw { statusCode: 401, message: 'Invalid staff credentials' };
  }

  // Get staff info from staff table
  const staffResult = await db.query(
    'SELECT staff_id, department_id, name, email, role_title FROM staff WHERE email = $1',
    [email]
  );

  if (staffResult.rows.length === 0) {
    console.log('Staff member not found in staff table');
    throw { statusCode: 401, message: 'Invalid staff credentials' };
  }

  const staff = staffResult.rows[0];
  console.log('Staff found:', staff.staff_id, staff.name);

  // Get department info
  const deptResult = await db.query(
    'SELECT name FROM department WHERE department_id = $1',
    [staff.department_id]
  );

  const departmentName = deptResult.rows[0]?.name || 'Unknown';

  // Extract username from email (e.g., bia.cole from bia.cole@mubi.mk.net)
  const username = email.split('@')[0].replace('.', '_');

  // Expected password format: username123 (e.g., bia_cole123)
  const expectedPassword = `${username}123`;

  console.log('Expected password format:', expectedPassword);
  console.log('Provided password:', password);

  if (password !== expectedPassword) {
    console.log('Password mismatch');
    throw { statusCode: 401, message: 'Invalid staff credentials' };
  }

  // Generate JWT token with staff info
  // NOTE: We store the password in the token (encrypted via JWT) so we can create
  // database connections using the staff member's database user credentials
  const tokenPayload = {
    staffId: staff.staff_id,
    email: staff.email,
    name: staff.name,
    department: departmentName,
    departmentId: staff.department_id,
    role: staff.role_title,
    isStaff: true,
    dbPassword: password, // Store for database authentication
  };
  
  console.log('[Staff Auth Service] Token payload password type:', typeof password);
  console.log('[Staff Auth Service] Token payload password value:', password ? '***PROVIDED***' : 'MISSING');
  console.log('[Staff Auth Service] Token payload includes dbPassword:', 'dbPassword' in tokenPayload);
  
  const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '7d' });

  console.log('Staff login successful');

  return {
    staff: {
      staff_id: staff.staff_id,
      name: staff.name,
      email: staff.email,
      role_title: staff.role_title,
      department: departmentName,
      department_id: staff.department_id,
    },
    token,
  };
}

/**
 * Get current staff member info
 */
async function getCurrentStaff(staffId) {
  const result = await db.query(
    `SELECT s.staff_id, s.name, s.email, s.role_title, s.department_id, d.name as department
     FROM staff s
     JOIN department d ON s.department_id = d.department_id
     WHERE s.staff_id = $1`,
    [staffId]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'Staff member not found' };
  }

  return result.rows[0];
}

module.exports = {
  staffSignIn,
  getCurrentStaff,
  isStaffEmail,
  getDepartmentFromEmail,
  getDepartmentName,
};
