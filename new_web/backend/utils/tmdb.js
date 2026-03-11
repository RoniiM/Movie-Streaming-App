const axios = require('axios');
require('dotenv').config();

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';

/**
 * Search for a movie on TMDB by title and optionally year
 */
async function searchMovie(title, year = null) {
  try {
    const params = {
      api_key: TMDB_API_KEY,
      query: title,
      include_adult: true,
    };
    
    // If year is provided, add it to improve accuracy
    if (year) {
      params.year = year;
    }
    
    const response = await axios.get(`${TMDB_BASE_URL}/search/movie`, {
      params: params,
    });
    
    // If we have results and a year was provided, try to match by year
    if (response.data.results && response.data.results.length > 0 && year) {
      // Try to find exact year match first
      const exactMatch = response.data.results.find(movie => {
        const movieYear = movie.release_date ? parseInt(movie.release_date.split('-')[0]) : null;
        return movieYear === parseInt(year);
      });
      
      if (exactMatch) {
        console.log(`[TMDB] Found exact match for "${title}" (${year})`);
        return exactMatch;
      }
      
      console.log(`[TMDB] No exact year match for "${title}" (${year}), using first result`);
    }
    
    return response.data.results[0] || null;
  } catch (error) {
    console.error('TMDB search error:', error.message);
    return null;
  }
}

/**
 * Get movie details from TMDB
 */
async function getMovieDetails(tmdbId) {
  try {
    const response = await axios.get(`${TMDB_BASE_URL}/movie/${tmdbId}`, {
      params: {
        api_key: TMDB_API_KEY,
        append_to_response: 'images,credits',
      },
    });
    return response.data;
  } catch (error) {
    console.error('TMDB details error:', error.message);
    return null;
  }
}

/**
 * Get poster URL for a movie
 */
function getPosterUrl(posterPath, size = 'w500') {
  if (!posterPath) return null;
  return `${TMDB_IMAGE_BASE_URL}/${size}${posterPath}`;
}

/**
 * Get backdrop URL for a movie
 */
function getBackdropUrl(backdropPath, size = 'w1280') {
  if (!backdropPath) return null;
  return `${TMDB_IMAGE_BASE_URL}/${size}${backdropPath}`;
}

/**
 * Get all available posters for a movie from TMDB
 */
async function getMoviePosters(tmdbId) {
  try {
    const response = await axios.get(`${TMDB_BASE_URL}/movie/${tmdbId}/images`, {
      params: {
        api_key: TMDB_API_KEY,
        include_image_language: 'en,null', // English and language-neutral posters
      },
    });
    
    // Return posters with their paths and URLs
    return response.data.posters.map(poster => ({
      path: poster.file_path,
      url: getPosterUrl(poster.file_path),
      width: poster.width,
      height: poster.height,
      vote_average: poster.vote_average,
      vote_count: poster.vote_count,
    }));
  } catch (error) {
    console.error('TMDB posters error:', error.message);
    return [];
  }
}

/**
 * Get all available backdrops for a movie from TMDB
 */
async function getMovieBackdrops(tmdbId) {
  try {
    const response = await axios.get(`${TMDB_BASE_URL}/movie/${tmdbId}/images`, {
      params: {
        api_key: TMDB_API_KEY,
        include_image_language: 'en,null',
      },
    });
    
    return response.data.backdrops.map(backdrop => ({
      path: backdrop.file_path,
      url: getBackdropUrl(backdrop.file_path),
      width: backdrop.width,
      height: backdrop.height,
      vote_average: backdrop.vote_average,
      vote_count: backdrop.vote_count,
    }));
  } catch (error) {
    console.error('TMDB backdrops error:', error.message);
    return [];
  }
}

module.exports = {
  searchMovie,
  getMovieDetails,
  getPosterUrl,
  getBackdropUrl,
  getMoviePosters,
  getMovieBackdrops,
};
