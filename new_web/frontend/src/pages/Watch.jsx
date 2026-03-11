import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { filmsAPI, viewingAPI } from '../utils/api';

const Watch = () => {
  const { filmId, viewingId } = useParams();
  const navigate = useNavigate();
  const [film, setFilm] = useState(null);
  const [loading, setLoading] = useState(true);
  const completedRef = useRef(false);

  useEffect(() => {
    fetchFilm();
    // Mark as completed when component unmounts (only if not already completed)
    return () => {
      if (viewingId && !completedRef.current) {
        viewingAPI.completeViewing(viewingId).catch(console.error);
      }
    };
  }, [filmId, viewingId]);

  const fetchFilm = async () => {
    try {
      const response = await filmsAPI.getById(filmId);
      setFilm(response.data.film);
    } catch (err) {
      console.error('Failed to load film:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExit = async () => {
    if (viewingId && !completedRef.current) {
      completedRef.current = true;
      await viewingAPI.completeViewing(viewingId);
    }
    navigate(`/film/${filmId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Exit Button */}
      <button
        onClick={handleExit}
        className="fixed top-4 right-4 z-50 bg-gray-800/80 hover:bg-gray-700 text-white px-4 py-2 rounded-lg transition"
      >
        ← Exit
      </button>

      {/* Video Player Placeholder */}
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center max-w-2xl">
          <h1 className="text-4xl font-bold mb-4">{film?.title}</h1>
          <div className="bg-gray-800 rounded-lg p-12 mb-6">
            <div className="text-6xl mb-4">▶</div>
            <p className="text-gray-400">Video player would be integrated here</p>
            <p className="text-sm text-gray-500 mt-2">
              In production, this would connect to your video streaming service
            </p>
          </div>
          <p className="text-gray-400 mb-2">{film?.synopsis}</p>
          <p className="text-sm text-gray-500">
            {film?.release_year} • {film?.runtime_min} min • {film?.genres}
          </p>
        </div>
      </div>
    </div>
  );
};

export default Watch;
