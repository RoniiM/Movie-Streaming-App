const { validationResult } = require('express-validator');
const staffAuthService = require('../services/staffAuthService');
const dashboardService = require('../services/staffDashboardService');

/**
 * POST /api/staff/auth/login
 */
async function staffLogin(req, res, next) {
  try {
    console.log('Staff login controller called');
    console.log('Request body:', req.body);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    const result = await staffAuthService.staffSignIn(email, password);

    console.log('Sending success response');
    res.json({
      message: 'Staff login successful',
      staff: result.staff,
      token: result.token,
    });
  } catch (error) {
    console.log('Staff login error:', error);
    next(error);
  }
}

/**
 * GET /api/staff/auth/me
 */
async function getCurrentStaff(req, res, next) {
  try {
    const staff = await staffAuthService.getCurrentStaff(req.staff.staffId);
    res.json({ staff });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/staff/auth/logout
 */
async function staffLogout(req, res) {
  res.json({ message: 'Logout successful' });
}

/**
 * GET /api/staff/dashboard
 * Returns dashboard data based on department
 */
async function getDashboard(req, res, next) {
  try {
    const department = req.staff.department;
    let dashboardData;

    switch (department) {
      case 'HR':
        dashboardData = await dashboardService.getHRDashboard();
        break;
      case 'Content':
        dashboardData = await dashboardService.getContentDashboard();
        break;
      case 'Data & Analytics':
        dashboardData = await dashboardService.getAnalyticsDashboard();
        break;
      case 'Customer Service':
        dashboardData = await dashboardService.getCustomerServiceDashboard();
        break;
      case 'Marketing':
        dashboardData = await dashboardService.getMarketingDashboard();
        break;
      case 'Finance':
        dashboardData = await dashboardService.getFinanceDashboard();
        break;
      default:
        dashboardData = await dashboardService.getGeneralStats();
    }

    res.json({
      department,
      data: dashboardData,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  staffLogin,
  staffLogout,
  getCurrentStaff,
  getDashboard,
};
