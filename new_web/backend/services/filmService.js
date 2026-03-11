const db = require('../utils/db');
const { searchMovie, getPosterUrl, getBackdropUrl } = require('../utils/tmdb');

/**
 * Calculate age from date of birth
 */
function calculateAge(dob) {
  const birthDate = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

/**
 * Check if film is restricted for user
 */
async function checkFilmRestriction(filmId, userId, isStaff = false) {
  // Staff members have no restrictions
  if (isStaff) {
    return { restricted: false, reason: null };
  }

  const userResult = await db.query(
    'SELECT dob, country_code FROM "USER" WHERE user_id = $1',
    [userId]
  );

  if (userResult.rows.length === 0) {
    return { restricted: false, reason: null };
  }

  const user = userResult.rows[0];
  const userAge = calculateAge(user.dob);
  const userCountry = user.country_code;

  // Check for country restrictions
  const countryRestriction = await db.query(
    `SELECT * FROM film_restriction 
     WHERE film_id = $1 
     AND restriction_type = 'COUNTRY' 
     AND country_code = $2
     AND (start_date IS NULL OR start_date <= CURRENT_DATE)
     AND (end_date IS NULL OR end_date >= CURRENT_DATE)`,
    [filmId, userCountry]
  );

  if (countryRestriction.rows.length > 0) {
    return { restricted: true, reason: 'COUNTRY', details: 'Not available in your country' };
  }

  // Check for age restrictions
  const ageRestriction = await db.query(
    `SELECT min_age FROM film_restriction 
     WHERE film_id = $1 
     AND restriction_type = 'AGE'
     AND (start_date IS NULL OR start_date <= CURRENT_DATE)
     AND (end_date IS NULL OR end_date >= CURRENT_DATE)`,
    [filmId]
  );

  if (ageRestriction.rows.length > 0) {
    const minAge = ageRestriction.rows[0].min_age;
    if (userAge < minAge) {
      return { restricted: true, reason: 'AGE', details: `Requires age ${minAge}+` };
    }
  }

  return { restricted: false, reason: null };
}

/**
 * Get all films with pagination, filtering, and TMDB data
 */
async function getAllFilms(userId, page = 1, limit = 20, genre = null, year = null, search = null, sortBy = 'title', isStaff = false) {
  const offset = (page - 1) * limit;
  
  // Build WHERE conditions and separate parameters
  let whereConditions = [];
  let filterParams = [];
  let paramIndex = 1;
  
  if (genre) {
    whereConditions.push(`fg.genre_id = $${paramIndex}`);
    filterParams.push(parseInt(genre));
    paramIndex++;
  }
  
  if (year) {
    whereConditions.push(`f.release_year = $${paramIndex}`);
    filterParams.push(parseInt(year));
    paramIndex++;
  }
  
  if (search) {
    whereConditions.push(`f.title ILIKE $${paramIndex}`);
    filterParams.push(`%${search}%`);
    paramIndex++;
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  let orderByClause = 'ORDER BY f.title ASC';
  if (sortBy === 'year') {
    orderByClause = 'ORDER BY f.release_year DESC, f.title ASC';
  } else if (sortBy === 'rating') {
    orderByClause = 'ORDER BY avg_rating DESC NULLS LAST, f.title ASC';
  }

  const query = `
    SELECT 
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    ${whereClause}
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path
    ${orderByClause}
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `;

  const queryParams = [...filterParams, limit, offset];
  const result = await db.query(query, queryParams);

  // Enhance with TMDB data and check restrictions
  const filmsWithData = await Promise.all(
    result.rows.map(async (film) => {
      const tmdbData = await searchMovie(film.title, film.release_year);
      const restriction = await checkFilmRestriction(film.film_id, userId, isStaff);
      
      // Use custom poster/backdrop if set, otherwise use TMDB default
      const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
      const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
      
      return {
        ...film,
        avg_rating: parseFloat(film.avg_rating).toFixed(1),
        poster_url: posterPath ? getPosterUrl(posterPath) : null,
        backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
        restricted: restriction.restricted,
        restriction_reason: restriction.reason,
        restriction_details: restriction.details,
      };
    })
  );

  // Get total count
  const countQuery = `
    SELECT COUNT(DISTINCT f.film_id) as total
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    ${whereClause}
  `;
  const countResult = await db.query(countQuery, filterParams);
  const total = parseInt(countResult.rows[0].total);

  return {
    films: filmsWithData,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get films for homepage (exclude restricted films)
 */
async function getHomepageFilms(userId, limit = 12, isStaff = false) {
  // Staff see all films without restrictions
  if (isStaff) {
    const query = `
      SELECT DISTINCT
        f.film_id,
        f.title,
        f.release_year,
        f.runtime_min,
        f.synopsis,
        f.age_rating,
        f.custom_poster_path,
        f.custom_backdrop_path,
        COALESCE(AVG(r.rating), 0) as avg_rating,
        COUNT(DISTINCT r.review_id) as review_count,
        STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
      FROM film f
      LEFT JOIN film_genre fg ON f.film_id = fg.film_id
      LEFT JOIN genre g ON fg.genre_id = g.genre_id
      LEFT JOIN review r ON f.film_id = r.film_id
      GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path
      ORDER BY f.release_year DESC, f.title ASC
      LIMIT $1
    `;

    const result = await db.query(query, [limit]);

    const filmsWithData = await Promise.all(
      result.rows.map(async (film) => {
        const tmdbData = await searchMovie(film.title, film.release_year);
        
        // Use custom poster/backdrop if set, otherwise use TMDB default
        const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
        const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
        
        return {
          ...film,
          avg_rating: parseFloat(film.avg_rating).toFixed(1),
          poster_url: posterPath ? getPosterUrl(posterPath) : null,
          backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
          tmdb_rating: tmdbData ? tmdbData.vote_average : null,
          restricted: false,
        };
      })
    );

    return filmsWithData;
  }
  const userResult = await db.query(
    'SELECT dob, country_code FROM "USER" WHERE user_id = $1',
    [userId]
  );

  if (userResult.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const user = userResult.rows[0];
  const userAge = calculateAge(user.dob);
  const userCountry = user.country_code;

  // Get films that are NOT restricted for this user
  const query = `
    SELECT DISTINCT
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    WHERE f.film_id NOT IN (
      -- Exclude country-restricted films
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'COUNTRY' 
      AND country_code = $1
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
    AND f.film_id NOT IN (
      -- Exclude age-restricted films
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'AGE' 
      AND min_age > $2
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path
    ORDER BY f.release_year DESC, f.title ASC
    LIMIT $3
  `;

  const result = await db.query(query, [userCountry, userAge, limit]);

  // Enhance with TMDB data
  const filmsWithData = await Promise.all(
    result.rows.map(async (film) => {
      const tmdbData = await searchMovie(film.title, film.release_year);
      
      // Use custom poster/backdrop if set, otherwise use TMDB default
      const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
      const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
      
      return {
        ...film,
        avg_rating: parseFloat(film.avg_rating).toFixed(1),
        poster_url: posterPath ? getPosterUrl(posterPath) : null,
        backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
        restricted: false,
      };
    })
  );

  return filmsWithData;
}

/**
 * Get film by ID with full details
 */
async function getFilmById(filmId, userId, isStaff = false) {
  const query = `
    SELECT 
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    WHERE f.film_id = $1
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path
  `;

  const result = await db.query(query, [filmId]);

  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'Film not found' };
  }

  const film = result.rows[0];
  const tmdbData = await searchMovie(film.title, film.release_year);
  const restriction = await checkFilmRestriction(film.film_id, userId, isStaff);

  // Use custom poster/backdrop if set, otherwise use TMDB default
  const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
  const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);

  // Check if film is in user's watchlist
  const watchlistResult = await db.query(
    'SELECT * FROM watchlist WHERE user_id = $1 AND film_id = $2',
    [userId, filmId]
  );

  return {
    ...film,
    avg_rating: parseFloat(film.avg_rating).toFixed(1),
    poster_url: posterPath ? getPosterUrl(posterPath) : null,
    backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
    tmdb_rating: tmdbData ? tmdbData.vote_average : null,
    restricted: restriction.restricted,
    restriction_reason: restriction.reason,
    restriction_details: restriction.details,
    in_watchlist: watchlistResult.rows.length > 0,
  };
}

/**
 * Search films by title
 */
async function searchFilms(userId, searchTerm, limit = 20) {
  return getAllFilms(userId, 1, limit, null, null, searchTerm);
}

/**
 * Get recently added films
 */
async function getRecentlyAdded(userId, limit = 12, isStaff = false) {
  const whereClause = isStaff ? '' : `
    WHERE f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'COUNTRY' 
      AND country_code = (SELECT country_code FROM "USER" WHERE user_id = $1)
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
    AND f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'AGE' 
      AND min_age > (
        SELECT EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) FROM "USER" WHERE user_id = $1
      )
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
  `;

  const query = `
    SELECT 
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      f.date_added,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    ${whereClause}
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path, f.date_added
    ORDER BY f.date_added DESC
    LIMIT $${isStaff ? '1' : '2'}
  `;

  const params = isStaff ? [limit] : [userId, limit];
  const result = await db.query(query, params);

  const filmsWithData = await Promise.all(
    result.rows.map(async (film) => {
      const tmdbData = await searchMovie(film.title, film.release_year);
      const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
      const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
      
      return {
        ...film,
        avg_rating: parseFloat(film.avg_rating).toFixed(1),
        poster_url: posterPath ? getPosterUrl(posterPath) : null,
        backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
        restricted: false,
      };
    })
  );

  return filmsWithData;
}

/**
 * Get top rated films
 */
async function getTopRated(userId, limit = 12, isStaff = false) {
  const whereClause = isStaff ? '' : `
    WHERE f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'COUNTRY' 
      AND country_code = (SELECT country_code FROM "USER" WHERE user_id = $1)
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
    AND f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'AGE' 
      AND min_age > (
        SELECT EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) FROM "USER" WHERE user_id = $1
      )
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
  `;

  const query = `
    SELECT 
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    ${whereClause}
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path
    HAVING COUNT(DISTINCT r.review_id) > 0
    ORDER BY AVG(r.rating) DESC, COUNT(DISTINCT r.review_id) DESC
    LIMIT $${isStaff ? '1' : '2'}
  `;

  const params = isStaff ? [limit] : [userId, limit];
  const result = await db.query(query, params);

  const filmsWithData = await Promise.all(
    result.rows.map(async (film) => {
      const tmdbData = await searchMovie(film.title, film.release_year);
      const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
      const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
      
      return {
        ...film,
        avg_rating: parseFloat(film.avg_rating).toFixed(1),
        poster_url: posterPath ? getPosterUrl(posterPath) : null,
        backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
        restricted: false,
      };
    })
  );

  return filmsWithData;
}

/**
 * Get trending films (most watched in last 7 days)
 */
async function getTrending(userId, limit = 12, isStaff = false) {
  const whereClause = isStaff ? '' : `
    AND f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'COUNTRY' 
      AND country_code = (SELECT country_code FROM "USER" WHERE user_id = $1)
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
    AND f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'AGE' 
      AND min_age > (
        SELECT EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) FROM "USER" WHERE user_id = $1
      )
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
  `;

  const query = `
    SELECT 
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      COUNT(DISTINCT v.viewing_id) as view_count,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    INNER JOIN viewing v ON f.film_id = v.film_id 
      AND v.started_at >= CURRENT_DATE - INTERVAL '7 days'
    WHERE 1=1 ${whereClause}
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path
    ORDER BY COUNT(DISTINCT v.viewing_id) DESC, f.title ASC
    LIMIT $${isStaff ? '1' : '2'}
  `;

  const params = isStaff ? [limit] : [userId, limit];
  const result = await db.query(query, params);

  const filmsWithData = await Promise.all(
    result.rows.map(async (film) => {
      const tmdbData = await searchMovie(film.title, film.release_year);
      const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
      const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
      
      return {
        ...film,
        avg_rating: parseFloat(film.avg_rating).toFixed(1),
        poster_url: posterPath ? getPosterUrl(posterPath) : null,
        backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
        restricted: false,
      };
    })
  );

  return filmsWithData;
}

/**
 * Get continue watching films for user
 */
async function getContinueWatching(userId, limit = 12) {
  const query = `
    SELECT DISTINCT ON (f.film_id)
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      v.started_at,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM viewing v
    INNER JOIN film f ON v.film_id = f.film_id
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    WHERE v.user_id = $1 
      AND v.completed_at IS NULL
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path, v.started_at
    ORDER BY f.film_id, v.started_at DESC
    LIMIT $2
  `;

  const result = await db.query(query, [userId, limit]);

  const filmsWithData = await Promise.all(
    result.rows.map(async (film) => {
      const tmdbData = await searchMovie(film.title, film.release_year);
      const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
      const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
      
      return {
        ...film,
        avg_rating: parseFloat(film.avg_rating).toFixed(1),
        poster_url: posterPath ? getPosterUrl(posterPath) : null,
        backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
        restricted: false,
      };
    })
  );

  return filmsWithData;
}

/**
 * Get films by genre
 */
async function getFilmsByGenre(userId, genreName, limit = 12, isStaff = false) {
  const whereClause = isStaff ? '' : `
    AND f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'COUNTRY' 
      AND country_code = (SELECT country_code FROM "USER" WHERE user_id = $1)
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
    AND f.film_id NOT IN (
      SELECT film_id FROM film_restriction 
      WHERE restriction_type = 'AGE' 
      AND min_age > (
        SELECT EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) FROM "USER" WHERE user_id = $1
      )
      AND (start_date IS NULL OR start_date <= CURRENT_DATE)
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    )
  `;

  const paramIndex = isStaff ? 1 : 2;
  const query = `
    SELECT 
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      f.custom_poster_path,
      f.custom_backdrop_path,
      COALESCE(AVG(r.rating), 0) as avg_rating,
      COUNT(DISTINCT r.review_id) as review_count,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres
    FROM film f
    INNER JOIN film_genre fg ON f.film_id = fg.film_id
    INNER JOIN genre g ON fg.genre_id = g.genre_id
    LEFT JOIN review r ON f.film_id = r.film_id
    WHERE g.name = $${paramIndex} ${whereClause}
    GROUP BY f.film_id, f.title, f.release_year, f.runtime_min, f.synopsis, f.age_rating, f.custom_poster_path, f.custom_backdrop_path
    ORDER BY f.release_year DESC, f.title ASC
    LIMIT $${paramIndex + 1}
  `;

  const params = isStaff ? [genreName, limit] : [userId, genreName, limit];
  const result = await db.query(query, params);

  const filmsWithData = await Promise.all(
    result.rows.map(async (film) => {
      const tmdbData = await searchMovie(film.title, film.release_year);
      const posterPath = film.custom_poster_path || (tmdbData ? tmdbData.poster_path : null);
      const backdropPath = film.custom_backdrop_path || (tmdbData ? tmdbData.backdrop_path : null);
      
      return {
        ...film,
        avg_rating: parseFloat(film.avg_rating).toFixed(1),
        poster_url: posterPath ? getPosterUrl(posterPath) : null,
        backdrop_url: backdropPath ? getBackdropUrl(backdropPath) : null,
        tmdb_rating: tmdbData ? tmdbData.vote_average : null,
        restricted: false,
      };
    })
  );

  return filmsWithData;
}

module.exports = {
  getAllFilms,
  getHomepageFilms,
  getFilmById,
  searchFilms,
  checkFilmRestriction,
  getRecentlyAdded,
  getTopRated,
  getTrending,
  getContinueWatching,
  getFilmsByGenre,
};
