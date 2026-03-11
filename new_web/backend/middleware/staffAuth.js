const jwt = require('jsonwebtoken');
const { createStaffPool } = require('../utils/staffDb');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Middleware to verify staff JWT token
 * Creates a database connection pool using the staff member's credentials
 */
function authenticateStaff(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }

    // Check if it's a staff token
    if (!decoded.isStaff) {
      return res.status(403).json({ error: 'Staff access required' });
    }

    // Create a database connection pool using staff credentials
    // This ensures all database operations use the staff member's database user
    // and are subject to database-level permissions (GRANT/REVOKE)
    try {
      console.log('[Staff Auth] Creating staff pool for:', decoded.email);
      console.log('[Staff Auth] Decoded token keys:', Object.keys(decoded));
      console.log('[Staff Auth] Decoded token has dbPassword:', 'dbPassword' in decoded);
      console.log('[Staff Auth] Decoded dbPassword type:', typeof decoded.dbPassword);
      console.log('[Staff Auth] Decoded dbPassword value:', decoded.dbPassword ? '***PROVIDED***' : 'MISSING/UNDEFINED');
      
      const staffPool = createStaffPool(decoded.email, decoded.dbPassword);
      
      req.staff = decoded;
      req.staffDb = staffPool; // Attach staff-specific database connection
      
      // Ensure pool is closed after request completes
      res.on('finish', async () => {
        try {
          console.log('[Staff Auth] Closing staff pool for:', decoded.email);
          await staffPool.end();
        } catch (poolErr) {
          console.error('[Staff Auth] Error closing staff database pool:', poolErr);
        }
      });
      
      next();
    } catch (poolError) {
      console.error('[Staff Auth] Error creating staff database pool:', poolError);
      console.error('[Staff Auth] Stack trace:', poolError.stack);
      return res.status(500).json({ error: 'Database connection failed', details: poolError.message });
    }
  });
}

/**
 * Middleware to check department access
 */
function requireDepartment(...allowedDepartments) {
  return (req, res, next) => {
    if (!req.staff) {
      return res.status(401).json({ error: 'Staff authentication required' });
    }

    if (!allowedDepartments.includes(req.staff.department)) {
      return res.status(403).json({ error: 'Access denied for this department' });
    }

    next();
  };
}

module.exports = {
  authenticateStaff,
  requireDepartment,
};
