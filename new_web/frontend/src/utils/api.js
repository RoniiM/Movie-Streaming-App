import axios from 'axios';

const API_BASE_URL = 'http://localhost:3000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  signup: (data) => api.post('/auth/signup', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  getCurrentUser: () => api.get('/auth/me'),
};

// Films API
export const filmsAPI = {
  getAll: (params) => api.get('/films', { params }),
  getHomepage: (params) => api.get('/films/homepage', { params }),
  getById: (filmId) => api.get(`/films/${filmId}`),
  search: (query, limit) => api.get('/films/search', { params: { q: query, limit } }),
  getRecentlyAdded: (params) => api.get('/films/recently-added', { params }),
  getTopRated: (params) => api.get('/films/top-rated', { params }),
  getTrending: (params) => api.get('/films/trending', { params }),
  getContinueWatching: (params) => api.get('/films/continue-watching', { params }),
  getByGenre: (genreName, params) => api.get(`/films/genre/${genreName}`, { params }),
};

// Genres API
export const genresAPI = {
  getAll: () => api.get('/genres'),
};

// Reviews API
export const reviewsAPI = {
  createReview: (filmId, data) => api.post(`/films/${filmId}/reviews`, data),
  getFilmReviews: (filmId) => api.get(`/films/${filmId}/reviews`),
  updateReview: (reviewId, data) => api.put(`/reviews/${reviewId}`, data),
  deleteReview: (reviewId) => api.delete(`/reviews/${reviewId}`),
  getUserReviews: (userId) => api.get(`/reviews/user/${userId}`),
};

// Watchlist API
export const watchlistAPI = {
  getWatchlist: () => api.get('/watchlist'),
  addToWatchlist: (filmId) => api.post('/watchlist', { filmId }),
  removeFromWatchlist: (filmId) => api.delete(`/watchlist/${filmId}`),
};

// Viewing API
export const viewingAPI = {
  startViewing: (filmId) => api.post('/viewing/start', { filmId }),
  completeViewing: (viewingId) => api.put(`/viewing/${viewingId}`),
  getHistory: () => api.get('/viewing/history'),
};

// Users API
export const usersAPI = {
  getProfile: (userId) => api.get(`/users/${userId}`),
  updateProfile: (userId, data) => api.put(`/users/${userId}`, data),
  getStatistics: (userId) => api.get(`/users/${userId}/statistics`),
  disableAccount: (userId) => api.post(`/users/${userId}/disable`),
  deleteAccount: (userId) => api.delete(`/users/${userId}`),
};

// Staff API
export const staffAPI = {
  login: (data) => api.post('/staff/auth/login', data),
  logout: () => api.post('/staff/auth/logout'),
  getCurrentStaff: () => api.get('/staff/auth/me'),
  getDashboard: () => api.get('/staff/dashboard'),
  deleteReview: (reviewId) => api.delete(`/staff/reviews/${reviewId}`),
};

// Content Management API (Content Department only)
export const contentAPI = {
  getAllFilms: (params) => api.get('/content/films', { params }),
  addFilm: (data) => api.post('/content/films', data),
  updateFilm: (filmId, data) => api.put(`/content/films/${filmId}`, data),
  deleteFilm: (filmId) => api.delete(`/content/films/${filmId}`),
  getFilmRestrictions: (filmId) => api.get(`/content/films/${filmId}/restrictions`),
  getAllGenres: () => api.get('/content/genres'),
  getAllCountries: () => api.get('/content/countries'),
  getPosterOptions: (filmId) => api.get(`/content/films/${filmId}/poster-options`),
  savePosterSelection: (filmId, data) => api.put(`/content/films/${filmId}/poster-selection`, data),
};

export default api;
