const db = require('../utils/db');

/**
 * Get general statistics (all departments)
 */
async function getGeneralStats() {
  // Total users
  const usersResult = await db.query('SELECT COUNT(*) as total FROM "USER"');
  
  // Total films
  const filmsResult = await db.query('SELECT COUNT(*) as total FROM film');
  
  // Total reviews
  const reviewsResult = await db.query('SELECT COUNT(*) as total FROM review');
  
  // Total viewings
  const viewingsResult = await db.query('SELECT COUNT(*) as total FROM viewing WHERE completed_at IS NOT NULL');
  
  // Active subscriptions
  const subsResult = await db.query('SELECT COUNT(*) as total FROM subscription WHERE status = $1', ['active']);

  return {
    total_users: parseInt(usersResult.rows[0].total),
    total_films: parseInt(filmsResult.rows[0].total),
    total_reviews: parseInt(reviewsResult.rows[0].total),
    total_viewings: parseInt(viewingsResult.rows[0].total),
    active_subscriptions: parseInt(subsResult.rows[0].total),
  };
}

/**
 * HR Dashboard - User management stats
 */
async function getHRDashboard() {
  const generalStats = await getGeneralStats();

  // Users by country
  const usersByCountry = await db.query(`
    SELECT country_code, COUNT(*) as count
    FROM "USER"
    GROUP BY country_code
    ORDER BY count DESC
    LIMIT 10
  `);

  // Recent registrations
  const recentUsers = await db.query(`
    SELECT user_id, email, first_name, last_name, country_code, created_at
    FROM "USER"
    ORDER BY created_at DESC
    LIMIT 10
  `);

  // User status breakdown
  const userStatus = await db.query(`
    SELECT status, COUNT(*) as count
    FROM "USER"
    GROUP BY status
  `);

  return {
    ...generalStats,
    users_by_country: usersByCountry.rows,
    recent_users: recentUsers.rows,
    user_status: userStatus.rows,
  };
}

/**
 * Content Dashboard - Film and content stats
 */
async function getContentDashboard() {
  const generalStats = await getGeneralStats();

  // Films by genre
  const filmsByGenre = await db.query(`
    SELECT g.name, COUNT(DISTINCT fg.film_id) as count
    FROM genre g
    LEFT JOIN film_genre fg ON g.genre_id = fg.genre_id
    GROUP BY g.genre_id, g.name
    ORDER BY count DESC
  `);

  // Most watched films
  const mostWatched = await db.query(`
    SELECT f.film_id, f.title, f.release_year, COUNT(v.viewing_id) as view_count
    FROM film f
    LEFT JOIN viewing v ON f.film_id = v.film_id AND v.completed_at IS NOT NULL
    GROUP BY f.film_id, f.title, f.release_year
    ORDER BY view_count DESC
    LIMIT 10
  `);

  // Films by year
  const filmsByYear = await db.query(`
    SELECT release_year, COUNT(*) as count
    FROM film
    GROUP BY release_year
    ORDER BY release_year DESC
  `);

  return {
    ...generalStats,
    films_by_genre: filmsByGenre.rows,
    most_watched_films: mostWatched.rows,
    films_by_year: filmsByYear.rows,
  };
}

/**
 * Data & Analytics Dashboard - Detailed analytics
 */
async function getAnalyticsDashboard() {
  const generalStats = await getGeneralStats();

  // Viewing trends (last 30 days)
  const viewingTrends = await db.query(`
    SELECT DATE(started_at) as date, COUNT(*) as count
    FROM viewing
    WHERE started_at >= CURRENT_DATE - INTERVAL '30 days'
    GROUP BY DATE(started_at)
    ORDER BY date DESC
  `);

  // Top rated films
  const topRated = await db.query(`
    SELECT f.film_id, f.title, AVG(r.rating) as avg_rating, COUNT(r.review_id) as review_count
    FROM film f
    JOIN review r ON f.film_id = r.film_id
    GROUP BY f.film_id, f.title
    HAVING COUNT(r.review_id) >= 1
    ORDER BY avg_rating DESC, review_count DESC
    LIMIT 10
  `);

  // Device usage
  const deviceUsage = await db.query(`
    SELECT d.device_type, COUNT(v.viewing_id) as view_count
    FROM device d
    LEFT JOIN viewing v ON d.device_id = v.device_id
    GROUP BY d.device_type
    ORDER BY view_count DESC
  `);

  return {
    ...generalStats,
    viewing_trends: viewingTrends.rows,
    top_rated_films: topRated.rows,
    device_usage: deviceUsage.rows,
  };
}

/**
 * Customer Service Dashboard - User issues and activity
 */
async function getCustomerServiceDashboard() {
  const generalStats = await getGeneralStats();

  // Recent user activity
  const recentActivity = await db.query(`
    SELECT u.user_id, u.email, u.first_name, u.last_name, v.started_at
    FROM "USER" u
    JOIN viewing v ON u.user_id = v.user_id
    ORDER BY v.started_at DESC
    LIMIT 20
  `);

  // Users with issues (e.g., no active subscription)
  const usersNoSub = await db.query(`
    SELECT u.user_id, u.email, u.first_name, u.last_name, u.created_at
    FROM "USER" u
    WHERE NOT EXISTS (
      SELECT 1 FROM subscription s
      WHERE s.user_id = u.user_id AND s.status = 'active'
    )
    ORDER BY u.created_at DESC
    LIMIT 10
  `);

  // Active users (watched in last 7 days)
  const activeUsers = await db.query(`
    SELECT COUNT(DISTINCT user_id) as count
    FROM viewing
    WHERE started_at >= CURRENT_DATE - INTERVAL '7 days'
  `);

  return {
    ...generalStats,
    recent_activity: recentActivity.rows,
    users_without_subscription: usersNoSub.rows,
    active_users_7days: parseInt(activeUsers.rows[0].count),
  };
}

/**
 * Marketing Dashboard - Engagement metrics
 */
async function getMarketingDashboard() {
  const generalStats = await getGeneralStats();

  // User growth (last 12 months)
  const userGrowth = await db.query(`
    SELECT 
      TO_CHAR(created_at, 'YYYY-MM') as month,
      COUNT(*) as new_users
    FROM "USER"
    WHERE created_at >= CURRENT_DATE - INTERVAL '12 months'
    GROUP BY TO_CHAR(created_at, 'YYYY-MM')
    ORDER BY month DESC
  `);

  // Popular genres (by views)
  const popularGenres = await db.query(`
    SELECT g.name, COUNT(v.viewing_id) as view_count
    FROM genre g
    JOIN film_genre fg ON g.genre_id = fg.genre_id
    JOIN viewing v ON fg.film_id = v.film_id
    WHERE v.completed_at IS NOT NULL
    GROUP BY g.genre_id, g.name
    ORDER BY view_count DESC
    LIMIT 10
  `);

  // Engagement rate (users who watched vs total users)
  const engagementResult = await db.query(`
    SELECT 
      (SELECT COUNT(DISTINCT user_id) FROM viewing)::float / 
      NULLIF((SELECT COUNT(*) FROM "USER"), 0) * 100 as engagement_rate
  `);

  return {
    ...generalStats,
    user_growth: userGrowth.rows,
    popular_genres: popularGenres.rows,
    engagement_rate: parseFloat(engagementResult.rows[0].engagement_rate || 0).toFixed(2),
  };
}

/**
 * Finance Dashboard - Revenue and subscription stats
 */
async function getFinanceDashboard() {
  const generalStats = await getGeneralStats();

  // Revenue by month (last 12 months)
  const revenueByMonth = await db.query(`
    SELECT 
      TO_CHAR(start_date, 'YYYY-MM') as month,
      SUM(price) as total_revenue,
      COUNT(*) as subscription_count
    FROM subscription
    WHERE start_date >= CURRENT_DATE - INTERVAL '12 months'
    GROUP BY TO_CHAR(start_date, 'YYYY-MM')
    ORDER BY month DESC
  `);

  // Subscription status breakdown
  const subStatus = await db.query(`
    SELECT status, COUNT(*) as count, SUM(price) as total_value
    FROM subscription
    GROUP BY status
  `);

  // Billing period breakdown
  const billingPeriods = await db.query(`
    SELECT billing_period, COUNT(*) as count, SUM(price) as total_value
    FROM subscription
    WHERE status = 'active'
    GROUP BY billing_period
  `);

  return {
    ...generalStats,
    revenue_by_month: revenueByMonth.rows,
    subscription_status: subStatus.rows,
    billing_periods: billingPeriods.rows,
  };
}

module.exports = {
  getGeneralStats,
  getHRDashboard,
  getContentDashboard,
  getAnalyticsDashboard,
  getCustomerServiceDashboard,
  getMarketingDashboard,
  getFinanceDashboard,
};
