import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { filmsAPI, reviewsAPI, watchlistAPI, viewingAPI, staffAPI } from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const FilmDetail = () => {
  const { filmId } = useParams();
  const navigate = useNavigate();
  const { user, staff } = useAuth();
  const [film, setFilm] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, reviewText: '' });
  const [editingReview, setEditingReview] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    fetchFilmDetails();
    fetchReviews();
  }, [filmId]);

  const fetchFilmDetails = async () => {
    try {
      setLoading(true);
      const response = await filmsAPI.getById(filmId);
      setFilm(response.data.film);
    } catch (err) {
      setError('Failed to load film details');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      const response = await reviewsAPI.getFilmReviews(filmId);
      setReviews(response.data.reviews);
    } catch (err) {
      console.error('Failed to load reviews:', err);
    }
  };

  const handleWatchlistToggle = async () => {
    try {
      if (film.in_watchlist) {
        await watchlistAPI.removeFromWatchlist(filmId);
        setToast('Removed from watchlist');
      } else {
        await watchlistAPI.addToWatchlist(filmId);
        setToast('Added to watchlist');
      }
      fetchFilmDetails();
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(err.response?.data?.error || 'Failed to update watchlist');
      setTimeout(() => setToast(''), 3000);
    }
  };

  const handleWatch = async () => {
    try {
      const response = await viewingAPI.startViewing(filmId);
      const viewingId = response.data.viewing.viewing_id;
      navigate(`/watch/${filmId}/${viewingId}`);
    } catch (err) {
      setToast(err.response?.data?.error || 'Failed to start viewing');
      setTimeout(() => setToast(''), 3000);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingReview) {
        await reviewsAPI.updateReview(editingReview.review_id, reviewForm);
        setToast('Review updated');
      } else {
        await reviewsAPI.createReview(filmId, reviewForm);
        setToast('Review submitted');
      }
      setShowReviewForm(false);
      setEditingReview(null);
      setReviewForm({ rating: 5, reviewText: '' });
      fetchReviews();
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(err.response?.data?.error || 'Failed to submit review');
      setTimeout(() => setToast(''), 3000);
    }
  };

  const handleEditReview = (review) => {
    setEditingReview(review);
    setReviewForm({ rating: review.rating, reviewText: review.review_text || '' });
    setShowReviewForm(true);
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Are you sure you want to delete this review?')) return;

    try {
      await reviewsAPI.deleteReview(reviewId);
      setToast('Review deleted');
      fetchReviews();
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(err.response?.data?.error || 'Failed to delete review');
      setTimeout(() => setToast(''), 3000);
    }
  };

  const handleStaffDeleteReview = async (reviewId) => {
    if (!window.confirm('Are you sure you want to delete this review as staff?')) return;

    try {
      await staffAPI.deleteReview(reviewId);
      setToast('Review deleted by staff');
      fetchReviews();
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(err.response?.data?.error || 'Failed to delete review');
      setTimeout(() => setToast(''), 3000);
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

  if (error || !film) {
    return (
      <>
        <Navbar />
        <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
          <div className="text-center">
            <p className="text-xl text-red-500 mb-4">{error || 'Film not found'}</p>
            <button
              onClick={() => navigate('/browse')}
              className="text-primary-400 hover:text-primary-300"
            >
              ← Back to Browse
            </button>
          </div>
        </div>
      </>
    );
  }

  const posterUrl = film.poster_url || 'https://via.placeholder.com/500x750?text=No+Poster';
  const backdropUrl = film.backdrop_url || 'https://via.placeholder.com/1280x720?text=No+Backdrop';

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-gray-900 text-white">
        {/* Toast Notification */}
        {toast && (
          <div className="fixed top-4 right-4 z-50 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg">
            {toast}
          </div>
        )}

        {/* Backdrop Hero */}
        <div
          className="relative h-[500px] bg-cover bg-center"
          style={{ backgroundImage: `url(${backdropUrl})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/80 to-transparent"></div>
        </div>

        <div className="container mx-auto px-4 -mt-64 relative z-10">
          <div className="flex flex-col md:flex-row gap-8">
            {/* Poster */}
            <div className="flex-shrink-0">
              <img
                src={posterUrl}
                alt={film.title}
                className="w-64 rounded-lg shadow-2xl"
              />
            </div>

            {/* Film Info */}
            <div className="flex-1">
              <h1 className="text-4xl font-bold mb-2">{film.title}</h1>
              <div className="flex items-center space-x-4 text-gray-400 mb-4">
                <span>{film.release_year}</span>
                <span>•</span>
                <span>{film.runtime_min} min</span>
                <span>•</span>
                <span className="px-2 py-1 bg-gray-700 rounded text-xs">{film.age_rating}</span>
              </div>

              <div className="flex items-center space-x-6 mb-6">
                <div>
                  <span className="text-yellow-400 text-2xl">★</span>
                  <span className="text-2xl font-bold ml-2">{film.avg_rating}</span>
                  <span className="text-gray-400 ml-2">({film.review_count} reviews)</span>
                </div>
                {film.tmdb_rating && (
                  <div className="text-gray-400">
                    TMDB: {film.tmdb_rating.toFixed(1)}
                  </div>
                )}
              </div>

              <p className="text-gray-300 mb-2">
                <strong>Genres:</strong> {film.genres}
              </p>

              <p className="text-gray-300 mb-6">{film.synopsis}</p>

              {/* Restriction Warning */}
              {film.restricted && (
                <div className="bg-red-500/20 border border-red-500 text-red-400 px-4 py-3 rounded mb-6">
                  <strong>Restricted:</strong> {film.restriction_details}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex space-x-4">
                <button
                  onClick={handleWatch}
                  disabled={film.restricted}
                  className="bg-primary-500 hover:bg-primary-600 text-white font-bold px-8 py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {film.restricted ? 'Not Available' : '▶ Watch Now'}
                </button>
                <button
                  onClick={handleWatchlistToggle}
                  className="bg-gray-700 hover:bg-gray-600 text-white font-bold px-6 py-3 rounded-lg transition"
                >
                  {film.in_watchlist ? '✓ In Watchlist' : '+ Add to Watchlist'}
                </button>
              </div>
            </div>
          </div>

          {/* Reviews Section */}
          <div className="mt-16">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">Reviews</h2>
              {!showReviewForm && (
                <button
                  onClick={() => setShowReviewForm(true)}
                  className="bg-primary-500 hover:bg-primary-600 text-white px-6 py-2 rounded-lg transition"
                >
                  Write a Review
                </button>
              )}
            </div>

            {/* Review Form */}
            {showReviewForm && (
              <div className="bg-gray-800 rounded-lg p-6 mb-8">
                <h3 className="text-xl font-bold mb-4">
                  {editingReview ? 'Edit Review' : 'Write Your Review'}
                </h3>
                <form onSubmit={handleReviewSubmit}>
                  <div className="mb-4">
                    <label className="block text-gray-300 mb-2">Rating</label>
                    <div className="flex space-x-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                          className={`text-3xl ${
                            star <= reviewForm.rating ? 'text-yellow-400' : 'text-gray-600'
                          }`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mb-4">
                    <label className="block text-gray-300 mb-2">Review (Optional)</label>
                    <textarea
                      value={reviewForm.reviewText}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, reviewText: e.target.value })
                      }
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      rows="4"
                      placeholder="Share your thoughts about this film..."
                    ></textarea>
                  </div>

                  <div className="flex space-x-4">
                    <button
                      type="submit"
                      className="bg-primary-500 hover:bg-primary-600 text-white px-6 py-2 rounded-lg transition"
                    >
                      {editingReview ? 'Update Review' : 'Submit Review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowReviewForm(false);
                        setEditingReview(null);
                        setReviewForm({ rating: 5, reviewText: '' });
                      }}
                      className="bg-gray-700 hover:bg-gray-600 text-white px-6 py-2 rounded-lg transition"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Reviews List */}
            {reviews.length === 0 ? (
              <p className="text-gray-400 text-center py-8">No reviews yet. Be the first to review!</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <div key={review.review_id} className="bg-gray-800 rounded-lg p-6">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="font-bold">
                          {review.first_name} {review.last_name}
                        </div>
                        <div className="text-sm text-gray-400">
                          {new Date(review.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-yellow-400">
                          {'★'.repeat(review.rating)}
                          {'☆'.repeat(5 - review.rating)}
                        </div>
                        {review.user_id === user?.user_id && (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleEditReview(review)}
                              className="text-primary-400 hover:text-primary-300 text-sm"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteReview(review.review_id)}
                              className="text-red-400 hover:text-red-300 text-sm"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                        {staff && staff.department === 'Content' && (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleStaffDeleteReview(review.review_id)}
                              className="text-red-400 hover:text-red-300 text-sm font-bold"
                            >
                              🗑️ Staff Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    {review.review_text && <p className="text-gray-300">{review.review_text}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default FilmDetail;
