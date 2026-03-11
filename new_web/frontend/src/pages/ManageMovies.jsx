import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { contentAPI } from '../utils/api';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const ManageMovies = () => {
  const navigate = useNavigate();
  const { staff } = useAuth();
  const [films, setFilms] = useState([]);
  const [genres, setGenres] = useState([]);
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingFilm, setEditingFilm] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    releaseYear: new Date().getFullYear(),
    runtimeMin: '',
    synopsis: '',
    ageRating: '',
    genreIds: [],
    restrictions: {
      restrictedCountries: [],
    },
  });
  const [toast, setToast] = useState('');
  
  // Poster selection state
  const [showPosterModal, setShowPosterModal] = useState(false);
  const [posterOptions, setPosterOptions] = useState({ posters: [], backdrops: [] });
  const [selectedFilmForPoster, setSelectedFilmForPoster] = useState(null);
  const [selectedPoster, setSelectedPoster] = useState(null);
  const [selectedBackdrop, setSelectedBackdrop] = useState(null);
  const [loadingPosters, setLoadingPosters] = useState(false);

  useEffect(() => {
    // Check if user is Content department staff
    if (!staff || staff.department !== 'Content') {
      navigate('/');
      return;
    }
    fetchFilms();
    fetchGenres();
    fetchCountries();
  }, [staff, navigate]);

  const fetchFilms = async () => {
    try {
      setLoading(true);
      const response = await contentAPI.getAllFilms({ limit: 100 });
      setFilms(response.data.films);
    } catch (err) {
      console.error('Failed to load films:', err);
      showToast('Failed to load films', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchGenres = async () => {
    try {
      const response = await contentAPI.getAllGenres();
      setGenres(response.data.genres);
    } catch (err) {
      console.error('Failed to load genres:', err);
    }
  };

  const fetchCountries = async () => {
    try {
      const response = await contentAPI.getAllCountries();
      setCountries(response.data.countries);
    } catch (err) {
      console.error('Failed to load countries:', err);
    }
  };

  const showToast = (message, type = 'success') => {
    setToast(message);
    setTimeout(() => setToast(''), 3000);
  };

  const handleAdd = () => {
    setEditingFilm(null);
    setFormData({
      title: '',
      releaseYear: new Date().getFullYear(),
      runtimeMin: '',
      synopsis: '',
      ageRating: '',
      genreIds: [],
      restrictions: {
        restrictedCountries: [],
      },
    });
    setShowAddModal(true);
  };

  const handleEdit = async (film) => {
    setEditingFilm(film);
    
    // Fetch existing restrictions
    let restrictions = {
      restrictedCountries: [],
    };

    try {
      const response = await contentAPI.getFilmRestrictions(film.film_id);
      const restrictionsData = response.data.restrictions;
      
      console.log('[ManageMovies] Fetched restrictions:', restrictionsData);
      
      const countryRestrictions = restrictionsData.filter(r => r.restriction_type === 'COUNTRY');
      restrictions.restrictedCountries = countryRestrictions.map(r => r.country_code);
      
      console.log('[ManageMovies] Country restrictions:', restrictions.restrictedCountries);
    } catch (err) {
      console.error('Failed to load restrictions:', err);
    }

    setFormData({
      title: film.title,
      releaseYear: film.release_year,
      runtimeMin: film.runtime_min,
      synopsis: film.synopsis,
      ageRating: film.age_rating || '',
      genreIds: film.genre_ids ? film.genre_ids.split(',').map(Number) : [],
      restrictions,
    });
    setShowAddModal(true);
  };

  const handleDelete = async (filmId, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? This will remove all related data (reviews, watchlist entries, etc.)`)) {
      return;
    }

    try {
      await contentAPI.deleteFilm(filmId);
      showToast('Film deleted successfully', 'success');
      fetchFilms();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete film', 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingFilm) {
        await contentAPI.updateFilm(editingFilm.film_id, formData);
        showToast('Film updated successfully', 'success');
      } else {
        await contentAPI.addFilm(formData);
        showToast('Film added successfully', 'success');
      }
      setShowAddModal(false);
      fetchFilms();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save film', 'error');
    }
  };

  const handleGenreToggle = (genreId) => {
    setFormData((prev) => ({
      ...prev,
      genreIds: prev.genreIds.includes(genreId)
        ? prev.genreIds.filter((id) => id !== genreId)
        : [...prev.genreIds, genreId],
    }));
  };

  const handleCountryToggle = (countryCode) => {
    setFormData((prev) => ({
      ...prev,
      restrictions: {
        ...prev.restrictions,
        restrictedCountries: prev.restrictions.restrictedCountries.includes(countryCode)
          ? prev.restrictions.restrictedCountries.filter((code) => code !== countryCode)
          : [...prev.restrictions.restrictedCountries, countryCode],
      },
    }));
  };

  const handleSelectPoster = async (film) => {
    setSelectedFilmForPoster(film);
    setLoadingPosters(true);
    setShowPosterModal(true);
    
    try {
      const response = await contentAPI.getPosterOptions(film.film_id);
      setPosterOptions(response.data);
      setSelectedPoster(response.data.currentPoster);
      setSelectedBackdrop(response.data.currentBackdrop);
    } catch (err) {
      console.error('Failed to load poster options:', err);
      showToast('Failed to load poster options', 'error');
      setShowPosterModal(false);
    } finally {
      setLoadingPosters(false);
    }
  };

  const handleSavePosterSelection = async () => {
    try {
      await contentAPI.savePosterSelection(selectedFilmForPoster.film_id, {
        posterPath: selectedPoster,
        backdropPath: selectedBackdrop,
      });
      showToast('Poster selection saved successfully', 'success');
      setShowPosterModal(false);
      fetchFilms(); // Refresh the list
    } catch (err) {
      console.error('Failed to save poster selection:', err);
      showToast('Failed to save poster selection', 'error');
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="min-h-screen bg-gray-900 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-gray-900 text-white">
        {/* Toast */}
        {toast && (
          <div className="fixed top-4 right-4 z-50 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg">
            {toast}
          </div>
        )}

        {/* Add/Edit Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/70 z-50 overflow-y-auto">
            <div className="min-h-screen flex items-center justify-center p-4 py-8">
              <div className="bg-gray-800 rounded-lg p-8 max-w-2xl w-full my-8">
              <h2 className="text-2xl font-bold mb-6">
                {editingFilm ? 'Edit Film' : 'Add New Film'}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-gray-300 mb-2">Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-300 mb-2">Release Year *</label>
                    <input
                      type="number"
                      value={formData.releaseYear}
                      onChange={(e) => setFormData({ ...formData, releaseYear: parseInt(e.target.value) })}
                      required
                      min="1800"
                      max="2100"
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-300 mb-2">Runtime (minutes) *</label>
                    <input
                      type="number"
                      value={formData.runtimeMin}
                      onChange={(e) => setFormData({ ...formData, runtimeMin: parseInt(e.target.value) })}
                      required
                      min="1"
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">Age Rating</label>
                  <select
                    value={formData.ageRating}
                    onChange={(e) => setFormData({ ...formData, ageRating: e.target.value })}
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">None</option>
                    <option value="G">G - General Audiences</option>
                    <option value="PG">PG - Parental Guidance (10+)</option>
                    <option value="PG-13">PG-13 - Parents Strongly Cautioned (13+)</option>
                    <option value="R">R - Restricted (17+)</option>
                    <option value="NC-17">NC-17 - No One 17 and Under (18+)</option>
                  </select>
                  {formData.ageRating && (
                    <p className="text-sm text-gray-400 mt-1">
                      Age restriction will be automatically applied based on rating
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">Synopsis *</label>
                  <textarea
                    value={formData.synopsis}
                    onChange={(e) => setFormData({ ...formData, synopsis: e.target.value })}
                    required
                    rows="4"
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  ></textarea>
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">Genres *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {genres.map((genre) => (
                      <label key={genre.genre_id} className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.genreIds.includes(genre.genre_id)}
                          onChange={() => handleGenreToggle(genre.genre_id)}
                          className="w-4 h-4"
                        />
                        <span className="text-sm">{genre.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Restrictions Section */}
                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-lg font-bold text-gray-300 mb-4">Country Restrictions</h3>

                  {/* Country Restrictions */}
                  <div>
                    <label className="block text-gray-300 font-semibold mb-2">
                      Restricted Countries (film will not be available in these countries)
                    </label>
                    <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto bg-gray-750 p-3 rounded">
                      {countries.map((country) => (
                        <label key={country.country_code} className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.restrictions.restrictedCountries.includes(country.country_code)}
                            onChange={() => handleCountryToggle(country.country_code)}
                            className="w-4 h-4"
                          />
                          <span className="text-sm">{country.name} ({country.country_code})</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex space-x-4 pt-4">
                  <button
                    type="submit"
                    className="flex-1 bg-primary-500 hover:bg-primary-600 text-white font-bold py-3 rounded-lg transition"
                  >
                    {editingFilm ? 'Update Film' : 'Add Film'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-lg transition"
                  >
                    Cancel
                  </button>
                </div>
              </form>
              </div>
            </div>
          </div>
        )}

        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-4xl font-bold">Manage Movies</h1>
            <button
              onClick={handleAdd}
              className="bg-primary-500 hover:bg-primary-600 text-white font-bold px-6 py-3 rounded-lg transition"
            >
              + Add New Film
            </button>
          </div>

          {films.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-xl">No films in the database yet.</p>
            </div>
          ) : (
            <div className="bg-gray-800 rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left">Title</th>
                    <th className="px-6 py-3 text-left">Year</th>
                    <th className="px-6 py-3 text-left">Runtime</th>
                    <th className="px-6 py-3 text-left">Genres</th>
                    <th className="px-6 py-3 text-left">Age Rating</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {films.map((film) => (
                    <tr key={film.film_id} className="border-b border-gray-700 hover:bg-gray-750">
                      <td className="px-6 py-4 font-semibold">{film.title}</td>
                      <td className="px-6 py-4">{film.release_year}</td>
                      <td className="px-6 py-4">{film.runtime_min} min</td>
                      <td className="px-6 py-4 text-sm">{film.genres || 'N/A'}</td>
                      <td className="px-6 py-4">{film.age_rating || 'N/A'}</td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleSelectPoster(film)}
                          className="text-blue-400 hover:text-blue-300 mr-4"
                        >
                          🎨 Poster
                        </button>
                        <button
                          onClick={() => handleEdit(film)}
                          className="text-primary-400 hover:text-primary-300 mr-4"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(film.film_id, film.title)}
                          className="text-red-400 hover:text-red-300"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Poster Selection Modal */}
        {showPosterModal && (
          <div className="fixed inset-0 bg-black/70 z-50 overflow-y-auto">
            <div className="min-h-screen flex items-center justify-center p-4 py-8">
              <div className="bg-gray-800 rounded-lg p-8 max-w-6xl w-full my-8">
                <h2 className="text-2xl font-bold mb-6">
                  Select Poster for "{selectedFilmForPoster?.title}"
                </h2>

                {loadingPosters ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* Posters Section */}
                    <div>
                      <h3 className="text-xl font-bold mb-4">Posters ({posterOptions.posters?.length || 0})</h3>
                      {posterOptions.posters && posterOptions.posters.length > 0 ? (
                        <div className="grid grid-cols-4 gap-4 max-h-96 overflow-y-auto">
                          {posterOptions.posters.map((poster, index) => (
                            <div
                              key={index}
                              onClick={() => setSelectedPoster(poster.path)}
                              className={`cursor-pointer border-4 rounded-lg overflow-hidden transition ${
                                selectedPoster === poster.path
                                  ? 'border-primary-500 scale-105'
                                  : 'border-transparent hover:border-gray-500'
                              }`}
                            >
                              <img
                                src={poster.url}
                                alt={`Poster ${index + 1}`}
                                className="w-full h-auto"
                              />
                              <div className="bg-gray-900 p-2 text-xs text-center">
                                {poster.width} × {poster.height}
                                {poster.vote_average > 0 && (
                                  <span className="ml-2">⭐ {poster.vote_average.toFixed(1)}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-400">No posters available from TMDB</p>
                      )}
                    </div>

                    {/* Backdrops Section */}
                    <div>
                      <h3 className="text-xl font-bold mb-4">Backdrops ({posterOptions.backdrops?.length || 0})</h3>
                      {posterOptions.backdrops && posterOptions.backdrops.length > 0 ? (
                        <div className="grid grid-cols-2 gap-4 max-h-96 overflow-y-auto">
                          {posterOptions.backdrops.map((backdrop, index) => (
                            <div
                              key={index}
                              onClick={() => setSelectedBackdrop(backdrop.path)}
                              className={`cursor-pointer border-4 rounded-lg overflow-hidden transition ${
                                selectedBackdrop === backdrop.path
                                  ? 'border-primary-500 scale-105'
                                  : 'border-transparent hover:border-gray-500'
                              }`}
                            >
                              <img
                                src={backdrop.url}
                                alt={`Backdrop ${index + 1}`}
                                className="w-full h-auto"
                              />
                              <div className="bg-gray-900 p-2 text-xs text-center">
                                {backdrop.width} × {backdrop.height}
                                {backdrop.vote_average > 0 && (
                                  <span className="ml-2">⭐ {backdrop.vote_average.toFixed(1)}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-400">No backdrops available from TMDB</p>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex space-x-4 pt-4">
                      <button
                        onClick={handleSavePosterSelection}
                        className="flex-1 bg-primary-500 hover:bg-primary-600 text-white font-bold py-3 rounded-lg transition"
                      >
                        Save Selection
                      </button>
                      <button
                        onClick={() => setShowPosterModal(false)}
                        className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-lg transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      <Footer />
    </>
  );
};

export default ManageMovies;
