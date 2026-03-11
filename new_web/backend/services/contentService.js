const db = require('../utils/db');
const { searchMovie, getMoviePosters, getMovieBackdrops } = require('../utils/tmdb');

/**
 * Get all films with full details (for content management)
 * @param {Object} staffDb - Staff-specific database connection (optional, uses default if not provided)
 */
async function getAllFilmsForManagement(staffDb = null, page = 1, limit = 50) {
  const dbConnection = staffDb || db; // Use staff connection if provided, otherwise default
  const offset = (page - 1) * limit;

  console.log('[Content Service] Getting films, using staff connection:', !!staffDb);

  const query = `
    SELECT 
      f.film_id,
      f.title,
      f.release_year,
      f.runtime_min,
      f.synopsis,
      f.age_rating,
      STRING_AGG(DISTINCT g.name, ', ' ORDER BY g.name) as genres,
      STRING_AGG(DISTINCT g.genre_id::text, ',') as genre_ids
    FROM film f
    LEFT JOIN film_genre fg ON f.film_id = fg.film_id
    LEFT JOIN genre g ON fg.genre_id = g.genre_id
    GROUP BY f.film_id
    ORDER BY f.title ASC
    LIMIT $1 OFFSET $2
  `;

  try {
    const result = await dbConnection.query(query, [limit, offset]);
    console.log('[Content Service] Films query successful, found:', result.rows.length);

    // Get total count
    const countResult = await dbConnection.query('SELECT COUNT(*) as total FROM film');
    const total = parseInt(countResult.rows[0].total);

    return {
      films: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    console.error('[Content Service] Error in getAllFilmsForManagement:', error);
    console.error('[Content Service] Error details:', error.message);
    throw error;
  }
}

/**
 * Add a new film
 * @param {Object} staffDb - Staff-specific database connection
 */
async function addFilm(staffDb, filmData) {
  const dbConnection = staffDb || db;
  const { title, releaseYear, runtimeMin, synopsis, ageRating, genreIds } = filmData;

  // Insert film
  const filmResult = await dbConnection.query(
    `INSERT INTO film (title, release_year, runtime_min, synopsis, age_rating)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING film_id, title, release_year, runtime_min, synopsis, age_rating`,
    [title, releaseYear, runtimeMin, synopsis, ageRating]
  );

  const film = filmResult.rows[0];

  // Insert film-genre relationships
  if (genreIds && genreIds.length > 0) {
    for (const genreId of genreIds) {
      await dbConnection.query(
        'INSERT INTO film_genre (film_id, genre_id) VALUES ($1, $2)',
        [film.film_id, genreId]
      );
    }
  }

  // Add restrictions if provided
  if (filmData.restrictions) {
    await updateFilmRestrictions(dbConnection, film.film_id, ageRating, filmData.restrictions);
  }

  return film;
}

/**
 * Update an existing film
 * @param {Object} staffDb - Staff-specific database connection
 */
async function updateFilm(staffDb, filmId, filmData) {
  const dbConnection = staffDb || db;
  const { title, releaseYear, runtimeMin, synopsis, ageRating, genreIds } = filmData;

  // Update film
  const filmResult = await dbConnection.query(
    `UPDATE film 
     SET title = $1, release_year = $2, runtime_min = $3, synopsis = $4, age_rating = $5
     WHERE film_id = $6
     RETURNING film_id, title, release_year, runtime_min, synopsis, age_rating`,
    [title, releaseYear, runtimeMin, synopsis, ageRating, filmId]
  );

  if (filmResult.rows.length === 0) {
    throw { statusCode: 404, message: 'Film not found' };
  }

  // Update genres - delete existing and insert new
  await dbConnection.query('DELETE FROM film_genre WHERE film_id = $1', [filmId]);

  if (genreIds && genreIds.length > 0) {
    for (const genreId of genreIds) {
      await dbConnection.query(
        'INSERT INTO film_genre (film_id, genre_id) VALUES ($1, $2)',
        [filmId, genreId]
      );
    }
  }

  // Update restrictions if provided
  if (filmData.restrictions) {
    await updateFilmRestrictions(dbConnection, filmId, ageRating, filmData.restrictions);
  }

  return filmResult.rows[0];
}

/**
 * Delete a film
 * @param {Object} staffDb - Staff-specific database connection
 */
async function deleteFilm(staffDb, filmId) {
  const dbConnection = staffDb || db;
  
  // Check if film exists
  const checkResult = await dbConnection.query('SELECT film_id FROM film WHERE film_id = $1', [filmId]);
  
  if (checkResult.rows.length === 0) {
    throw { statusCode: 404, message: 'Film not found' };
  }

  // Delete film-genre relationships first (foreign key constraint)
  await dbConnection.query('DELETE FROM film_genre WHERE film_id = $1', [filmId]);

  // Delete reviews
  await dbConnection.query('DELETE FROM review WHERE film_id = $1', [filmId]);

  // Delete from watchlist
  await dbConnection.query('DELETE FROM watchlist WHERE film_id = $1', [filmId]);

  // Delete viewing records
  await dbConnection.query('DELETE FROM viewing WHERE film_id = $1', [filmId]);

  // Delete film restrictions
  await dbConnection.query('DELETE FROM film_restriction WHERE film_id = $1', [filmId]);

  // Finally delete the film
  await dbConnection.query('DELETE FROM film WHERE film_id = $1', [filmId]);

  return { message: 'Film deleted successfully' };
}

/**
 * Get all genres
 * @param {Object} staffDb - Staff-specific database connection (optional)
 */
async function getAllGenres(staffDb = null) {
  const dbConnection = staffDb || db;
  const result = await dbConnection.query('SELECT genre_id, name FROM genre ORDER BY name ASC');
  return result.rows;
}

/**
 * Get all countries
 * @param {Object} staffDb - Staff-specific database connection (optional)
 */
async function getAllCountries(staffDb = null) {
  const dbConnection = staffDb || db;
  const result = await dbConnection.query('SELECT country_code, name FROM country ORDER BY name ASC');
  return result.rows;
}

/**
 * Get restrictions for a film
 * @param {Object} staffDb - Staff-specific database connection (optional)
 */
async function getFilmRestrictions(staffDb = null, filmId) {
  const dbConnection = staffDb || db;
  console.log('[Content Service] Getting restrictions for film:', filmId);
  const result = await dbConnection.query(
    'SELECT restriction_id, restriction_type, min_age, country_code FROM film_restriction WHERE film_id = $1',
    [filmId]
  );
  console.log('[Content Service] Found restrictions:', result.rows.length);
  return result.rows;
}

/**
 * Map age ratings to minimum ages
 */
function getMinAgeFromRating(ageRating) {
  if (!ageRating) return null;
  
  const rating = ageRating.toUpperCase().trim();
  const ageMap = {
    'G': null,           // General Audiences - no restriction
    'PG': 10,            // Parental Guidance - 10+
    'PG-13': 13,         // Parents Strongly Cautioned - 13+
    'R': 17,             // Restricted - 17+
    'NC-17': 18,         // No One 17 and Under Admitted - 18+
  };
  
  return ageMap[rating] !== undefined ? ageMap[rating] : null;
}

/**
 * Update film restrictions
 * @param {Object} dbConnection - Database connection (staff-specific or default)
 */
async function updateFilmRestrictions(dbConnection, filmId, ageRating, restrictions) {
  // Delete existing restrictions
  await dbConnection.query('DELETE FROM film_restriction WHERE film_id = $1', [filmId]);

  // Automatically add age restriction based on age rating
  const minAge = getMinAgeFromRating(ageRating);
  if (minAge !== null) {
    await dbConnection.query(
      `INSERT INTO film_restriction (film_id, restriction_type, min_age, reason_note)
       VALUES ($1, 'AGE', $2, $3)`,
      [filmId, minAge, 'Age Too Low']
    );
  }

  // Add country restrictions
  if (restrictions.restrictedCountries && restrictions.restrictedCountries.length > 0) {
    for (const countryCode of restrictions.restrictedCountries) {
      await dbConnection.query(
        `INSERT INTO film_restriction (film_id, restriction_type, country_code, reason_note)
         VALUES ($1, 'COUNTRY', $2, $3)`,
        [filmId, countryCode, 'Blocked in Country']
      );
    }
  }
}

/**
 * Get available poster options from TMDB for a film
 * @param {Object} staffDb - Staff-specific database connection
 */
async function getPosterOptions(staffDb, filmId) {
  const dbConnection = staffDb || db;
  
  // Get film details
  const filmResult = await dbConnection.query(
    'SELECT title, release_year, tmdb_id FROM film WHERE film_id = $1',
    [filmId]
  );
  
  if (filmResult.rows.length === 0) {
    throw { statusCode: 404, message: 'Film not found' };
  }
  
  const film = filmResult.rows[0];
  
  // If we don't have TMDB ID, search for it first
  let tmdbId = film.tmdb_id;
  if (!tmdbId) {
    console.log('[Content Service] No TMDB ID, searching for film:', film.title);
    const tmdbData = await searchMovie(film.title, film.release_year);
    if (tmdbData) {
      tmdbId = tmdbData.id;
      // Save TMDB ID for future use
      await dbConnection.query(
        'UPDATE film SET tmdb_id = $1 WHERE film_id = $2',
        [tmdbId, filmId]
      );
    }
  }
  
  if (!tmdbId) {
    return { posters: [], backdrops: [] };
  }
  
  // Fetch all available posters and backdrops
  const [posters, backdrops] = await Promise.all([
    getMoviePosters(tmdbId),
    getMovieBackdrops(tmdbId)
  ]);
  
  return {
    posters,
    backdrops,
    currentPoster: film.custom_poster_path || (posters[0]?.path || null),
    currentBackdrop: film.custom_backdrop_path || (backdrops[0]?.path || null),
  };
}

/**
 * Save selected poster/backdrop for a film
 * @param {Object} staffDb - Staff-specific database connection
 */
async function savePosterSelection(staffDb, filmId, posterPath, backdropPath) {
  const dbConnection = staffDb || db;
  
  console.log('[Content Service] Saving poster selection for film:', filmId);
  
  await dbConnection.query(
    'UPDATE film SET custom_poster_path = $1, custom_backdrop_path = $2 WHERE film_id = $3',
    [posterPath || null, backdropPath || null, filmId]
  );
  
  return { message: 'Poster selection saved successfully' };
}

module.exports = {
  getAllFilmsForManagement,
  addFilm,
  updateFilm,
  deleteFilm,
  getAllGenres,
  getAllCountries,
  getFilmRestrictions,
  getPosterOptions,
  savePosterSelection,
};
