const { Pool } = require('pg');
require('dotenv').config();

/**
 * Create a database connection pool for a specific staff member
 * Uses the staff member's database user credentials
 */
function createStaffPool(email, password) {
  // Extract username from email (e.g., mike.sordo@mubi.ct.net -> mike_sordo)
  const username = email.split('@')[0].replace(/\./g, '_');
  
  console.log('[Staff DB] Creating pool - email:', email);
  console.log('[Staff DB] Password received:', password ? '***PROVIDED***' : 'UNDEFINED/NULL');
  console.log('[Staff DB] Password type:', typeof password);
  
  // If password is missing, throw error immediately
  if (!password || typeof password !== 'string') {
    throw new Error(`Invalid password for staff user ${username}. Password must be a non-empty string. Received type: ${typeof password}`);
  }
  
  // Parse the main database URL to get connection details
  const mainDbUrl = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/enterprise';
  
  // Handle both postgres:// and postgresql:// formats
  const normalizedUrl = mainDbUrl.replace('postgres://', 'postgresql://');
  const url = new URL(normalizedUrl);
  
  // Extract connection details
  const host = url.hostname;
  const port = url.port || '5432';
  const database = url.pathname.substring(1); // Remove leading slash
  
  console.log(`[Staff DB] Creating connection pool for user: ${username}, database: ${database}`);
  
  return new Pool({
    user: username,
    password: password,
    host: host,
    port: parseInt(port),
    database: database,
    max: 5, // Smaller pool for individual staff members
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

/**
 * Execute a query using staff-specific credentials
 */
async function executeAsStaff(staffPool, query, params = []) {
  const client = await staffPool.connect();
  try {
    const result = await client.query(query, params);
    return result;
  } finally {
    client.release();
  }
}

/**
 * Close a staff connection pool
 */
async function closeStaffPool(staffPool) {
  if (staffPool) {
    await staffPool.end();
  }
}

module.exports = {
  createStaffPool,
  executeAsStaff,
  closeStaffPool,
};
