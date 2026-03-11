import React, { useState, useEffect } from 'react';
import { watchlistAPI } from '../utils/api';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import FilmCard from '../components/FilmCard';

const Watchlist = () => {
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchWatchlist();
  }, []);

  const fetchWatchlist = async () => {
    try {
      setLoading(true);
      const response = await watchlistAPI.getWatchlist();
      setWatchlist(response.data.watchlist);
    } catch (err) {
      setError('Failed to load watchlist');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (filmId) => {
    if (!window.confirm('Remove this film from your watchlist?')) return;

    try {
      await watchlistAPI.removeFromWatchlist(filmId);
      setWatchlist(watchlist.filter((item) => item.film_id !== filmId));
    } catch (err) {
      setError('Failed to remove film');
      console.error(err);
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
        <div className="container mx-auto px-4 py-8">
          <h1 className="text-4xl font-bold mb-8">My Watchlist</h1>

          {error && (
            <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded mb-6">
              {error}
            </div>
          )}

          {watchlist.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-xl text-gray-400 mb-4">Your watchlist is empty</p>
              <a href="/browse" className="text-primary-400 hover:text-primary-300">
                Browse films to add →
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
              {watchlist.map((item) => (
                <div key={item.film_id} className="relative">
                  <FilmCard film={item} />
                  <button
                    onClick={() => handleRemove(item.film_id)}
                    className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white rounded-full w-8 h-8 flex items-center justify-center transition z-10"
                    title="Remove from watchlist"
                  >
                    ×
                  </button>
                  <div className="text-xs text-gray-400 mt-2">
                    Added {new Date(item.added_at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Watchlist;
