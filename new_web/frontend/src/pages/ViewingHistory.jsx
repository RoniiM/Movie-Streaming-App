import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { viewingAPI } from '../utils/api';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const ViewingHistory = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const response = await viewingAPI.getHistory();
      setHistory(response.data.history);
    } catch (err) {
      setError('Failed to load viewing history');
      console.error(err);
    } finally {
      setLoading(false);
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
          <h1 className="text-4xl font-bold mb-8">Viewing History</h1>

          {error && (
            <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded mb-6">
              {error}
            </div>
          )}

          {history.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-xl text-gray-400 mb-4">No viewing history yet</p>
              <a href="/browse" className="text-primary-400 hover:text-primary-300">
                Start watching films →
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              {history.map((item) => (
                <div
                  key={item.viewing_id}
                  className="bg-gray-800 rounded-lg p-6 flex items-center space-x-6"
                >
                  <img
                    src={item.poster_url || 'https://via.placeholder.com/100x150?text=No+Poster'}
                    alt={item.title}
                    className="w-24 h-36 object-cover rounded"
                  />
                  <div className="flex-1">
                    <Link
                      to={`/film/${item.film_id}`}
                      className="text-xl font-bold hover:text-primary-400 transition"
                    >
                      {item.title}
                    </Link>
                    <p className="text-gray-400 mt-1">{item.release_year} • {item.runtime_min} min</p>
                    <div className="mt-2 text-sm text-gray-400">
                      <div>Started: {new Date(item.started_at).toLocaleString()}</div>
                      {item.completed_at && (
                        <>
                          <div>Completed: {new Date(item.completed_at).toLocaleString()}</div>
                          {item.watch_duration_min && (
                            <div>Watch time: {item.watch_duration_min} minutes</div>
                          )}
                        </>
                      )}
                      {item.device_type && <div>Device: {item.device_type}</div>}
                    </div>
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

export default ViewingHistory;
