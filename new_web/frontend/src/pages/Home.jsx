import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { filmsAPI } from '../utils/api';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import FilmCard from '../components/FilmCard';

const Home = () => {
  const [featuredFilms, setFeaturedFilms] = useState([]);
  const [recentlyAdded, setRecentlyAdded] = useState([]);
  const [topRated, setTopRated] = useState([]);
  const [trending, setTrending] = useState([]);
  const [continueWatching, setContinueWatching] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAllCategories();
  }, []);

  const fetchAllCategories = async () => {
    try {
      setLoading(true);
      
      // Fetch all categories in parallel
      const [featuredRes, recentRes, topRatedRes, trendingRes, continueRes] = await Promise.allSettled([
        filmsAPI.getHomepage({ limit: 12 }),
        filmsAPI.getRecentlyAdded({ limit: 12 }),
        filmsAPI.getTopRated({ limit: 12 }),
        filmsAPI.getTrending({ limit: 12 }),
        filmsAPI.getContinueWatching({ limit: 12 }),
      ]);

      // Set data for each category (handle failures gracefully)
      if (featuredRes.status === 'fulfilled') {
        setFeaturedFilms(featuredRes.value.data.films);
      }
      if (recentRes.status === 'fulfilled') {
        setRecentlyAdded(recentRes.value.data.films);
      }
      if (topRatedRes.status === 'fulfilled') {
        setTopRated(topRatedRes.value.data.films);
      }
      if (trendingRes.status === 'fulfilled') {
        setTrending(trendingRes.value.data.films);
      }
      if (continueRes.status === 'fulfilled') {
        setContinueWatching(continueRes.value.data.films);
      }
    } catch (err) {
      setError('Failed to load films');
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
      <div className="min-h-screen text-white relative">
        {/* Whole page color shift background */}
        <div className="fixed inset-0 -z-10">
          <div className="absolute inset-0 bg-gray-900"></div>
          <div className="absolute inset-0 color-shift-layer-1"></div>
          <div className="absolute inset-0 color-shift-layer-2"></div>
          <div className="absolute inset-0 color-shift-layer-3"></div>
        </div>
        {/* Hero Section */}
        <div className="relative h-[500px] overflow-hidden">
          {/* EFFECT #1 + #4: KEN BURNS ZOOM + TEXT ANIMATION */}
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat ken-burns-zoom"
            style={{ backgroundImage: 'url(/slider-bg.jpg)' }}
          ></div>
          
          {/* EFFECT #6: COLOR SHIFT GRADIENT on hero - Synced with page */}
          <div className="absolute inset-0">
            <div className="absolute inset-0 color-shift-layer-1"></div>
            <div className="absolute inset-0 color-shift-layer-2"></div>
            <div className="absolute inset-0 color-shift-layer-3"></div>
          </div>
          
          <div className="relative container mx-auto px-4 h-full flex items-center">
            <div className="max-w-2xl">
              <h1 className="text-5xl font-bold mb-4 text-slide-in-left">
                Stream Classic & Independent Films
              </h1>
              <p className="text-xl mb-8 text-gray-200 text-slide-in-right">
                Discover hand-picked films from around the world. A new film every day.
              </p>
              <Link
                to="/browse"
                className="inline-block bg-primary-500 hover:bg-primary-600 text-white font-bold px-8 py-3 rounded-lg transition text-fade-in-up"
              >
                Browse All Films
              </Link>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="container mx-auto px-4 py-4">
            <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded mb-6">
              {error}
            </div>
          </div>
        )}

        {/* Continue Watching Section */}
        {continueWatching.length > 0 && (
          <div className="container mx-auto px-4 py-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">Continue Watching</h2>
              <Link to="/viewing-history" className="text-primary-400 hover:text-primary-300">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
              {continueWatching.map((film) => (
                <FilmCard key={film.film_id} film={film} />
              ))}
            </div>
          </div>
        )}

        {/* Featured Films Section */}
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-3xl font-bold">Featured Films</h2>
            <Link to="/browse" className="text-primary-400 hover:text-primary-300">
              View All →
            </Link>
          </div>
          {featuredFilms.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p>No films available at the moment.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
              {featuredFilms.map((film) => (
                <FilmCard key={film.film_id} film={film} />
              ))}
            </div>
          )}
        </div>

        {/* Trending This Week Section */}
        {trending.length > 0 && (
          <div className="container mx-auto px-4 py-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">🔥 Trending This Week</h2>
              <Link to="/browse" className="text-primary-400 hover:text-primary-300">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
              {trending.map((film) => (
                <FilmCard key={film.film_id} film={film} />
              ))}
            </div>
          </div>
        )}

        {/* Recently Added Section */}
        {recentlyAdded.length > 0 && (
          <div className="container mx-auto px-4 py-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">🆕 Recently Added</h2>
              <Link to="/browse" className="text-primary-400 hover:text-primary-300">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
              {recentlyAdded.map((film) => (
                <FilmCard key={film.film_id} film={film} />
              ))}
            </div>
          </div>
        )}

        {/* Top Rated Section */}
        {topRated.length > 0 && (
          <div className="container mx-auto px-4 py-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">⭐ Top Rated</h2>
              <Link to="/browse" className="text-primary-400 hover:text-primary-300">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
              {topRated.map((film) => (
                <FilmCard key={film.film_id} film={film} />
              ))}
            </div>
          </div>
        )}

        {/* Info Section */}
        <div className="bg-gray-800 py-16 mt-12">
          <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-3 gap-8 text-center">
              <div>
                <div className="text-4xl mb-4">🎬</div>
                <h3 className="text-xl font-bold mb-2">Curated Collection</h3>
                <p className="text-gray-400">
                  Hand-picked films from acclaimed directors and emerging talents
                </p>
              </div>
              <div>
                <div className="text-4xl mb-4">🌍</div>
                <h3 className="text-xl font-bold mb-2">Global Cinema</h3>
                <p className="text-gray-400">
                  Discover films from every corner of the world
                </p>
              </div>
              <div>
                <div className="text-4xl mb-4">📱</div>
                <h3 className="text-xl font-bold mb-2">Watch Anywhere</h3>
                <p className="text-gray-400">
                  Stream on any device, anytime, anywhere
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Home;
