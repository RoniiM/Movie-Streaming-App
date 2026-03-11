import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usersAPI, reviewsAPI } from '../utils/api';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const Profile = () => {
  const { user } = useAuth();
  const [statistics, setStatistics] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [profileData, setProfileData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    countryCode: '',
  });
  const [showDisableConfirm, setShowDisableConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      fetchStatistics();
      fetchUserReviews();
      setProfileData({
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        email: user.email || '',
        countryCode: user.country_code || '',
      });
    }
  }, [user]);

  const fetchStatistics = async () => {
    try {
      const response = await usersAPI.getStatistics(user.user_id);
      setStatistics(response.data.statistics);
    } catch (err) {
      console.error('Failed to load statistics:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserReviews = async () => {
    try {
      const response = await reviewsAPI.getUserReviews(user.user_id);
      setReviews(response.data.reviews);
    } catch (err) {
      console.error('Failed to load reviews:', err);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await usersAPI.updateProfile(user.user_id, profileData);
      setEditMode(false);
      // Update local storage
      const updatedUser = { ...user, ...profileData };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.location.reload();
    } catch (err) {
      console.error('Failed to update profile:', err);
    }
  };

  const handleDisableAccount = async () => {
    try {
      await usersAPI.disableAccount(user.user_id);
      // Logout user
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    } catch (err) {
      console.error('Failed to disable account:', err);
      alert('Failed to disable account. Please try again.');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await usersAPI.deleteAccount(user.user_id);
      // Logout user
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    } catch (err) {
      console.error('Failed to delete account:', err);
      alert('Failed to delete account. Please try again.');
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
        {/* Disable Account Confirmation Modal */}
        {showDisableConfirm && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
            <div className="bg-gray-800 rounded-lg p-8 max-w-md">
              <h3 className="text-2xl font-bold mb-4">Disable Account?</h3>
              <p className="text-gray-300 mb-6">
                Your account will be disabled and you won't be able to log in. To reactivate, you'll need to contact support.
              </p>
              <div className="flex space-x-4">
                <button
                  onClick={handleDisableAccount}
                  className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 rounded-lg transition"
                >
                  Disable Account
                </button>
                <button
                  onClick={() => setShowDisableConfirm(false)}
                  className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-lg transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Account Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
            <div className="bg-gray-800 rounded-lg p-8 max-w-md">
              <h3 className="text-2xl font-bold mb-4 text-red-500">Delete Account?</h3>
              <p className="text-gray-300 mb-4">
                <strong className="text-red-400">Warning:</strong> This action cannot be undone!
              </p>
              <p className="text-gray-300 mb-6">
                All your data will be permanently deleted including:
              </p>
              <ul className="list-disc list-inside text-gray-400 mb-6 space-y-1">
                <li>Profile information</li>
                <li>Reviews and ratings</li>
                <li>Watchlist</li>
                <li>Viewing history</li>
                <li>Subscription</li>
              </ul>
              <div className="flex space-x-4">
                <button
                  onClick={handleDeleteAccount}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-lg transition"
                >
                  Delete Permanently
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-lg transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="container mx-auto px-4 py-8">
          <h1 className="text-4xl font-bold mb-8">My Profile</h1>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Profile Info */}
            <div className="md:col-span-1">
              <div className="bg-gray-800 rounded-lg p-6">
                <div className="w-24 h-24 rounded-full bg-primary-500 flex items-center justify-center text-4xl font-bold mx-auto mb-4">
                  {user?.first_name?.[0] || 'U'}
                </div>

                {editMode ? (
                  <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <input
                      type="text"
                      value={profileData.firstName}
                      onChange={(e) => setProfileData({ ...profileData, firstName: e.target.value })}
                      placeholder="First Name"
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white"
                    />
                    <input
                      type="text"
                      value={profileData.lastName}
                      onChange={(e) => setProfileData({ ...profileData, lastName: e.target.value })}
                      placeholder="Last Name"
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white"
                    />
                    <input
                      type="email"
                      value={profileData.email}
                      onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                      placeholder="Email"
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white"
                    />
                    <input
                      type="text"
                      value={profileData.countryCode}
                      onChange={(e) => setProfileData({ ...profileData, countryCode: e.target.value })}
                      placeholder="Country Code"
                      maxLength="2"
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 text-white"
                    />
                    <div className="flex space-x-2">
                      <button
                        type="submit"
                        className="flex-1 bg-primary-500 hover:bg-primary-600 text-white py-2 rounded-lg"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-2 rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h2 className="text-2xl font-bold text-center mb-2">
                      {user?.first_name} {user?.last_name}
                    </h2>
                    <p className="text-gray-400 text-center mb-4">{user?.email}</p>
                    <div className="text-sm text-gray-400 space-y-1">
                      <p>Country: {user?.country_code}</p>
                      <p>Member since: {new Date(user?.created_at).toLocaleDateString()}</p>
                    </div>
                    <button
                      onClick={() => setEditMode(true)}
                      className="w-full mt-4 bg-primary-500 hover:bg-primary-600 text-white py-2 rounded-lg"
                    >
                      Edit Profile
                    </button>
                  </>
                )}
              </div>

              {/* Statistics */}
              {statistics && (
                <div className="bg-gray-800 rounded-lg p-6 mt-6">
                  <h3 className="text-xl font-bold mb-4">Statistics</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Films Watched</span>
                      <span className="font-bold">{statistics.total_viewings}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Reviews Written</span>
                      <span className="font-bold">{statistics.total_reviews}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Watchlist Items</span>
                      <span className="font-bold">{statistics.total_watchlist}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Watch Time</span>
                      <span className="font-bold">{statistics.total_watch_hours}h</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Account Management */}
              <div className="bg-gray-800 rounded-lg p-6 mt-6">
                <h3 className="text-xl font-bold mb-4">Account Management</h3>
                <div className="space-y-3">
                  <button
                    onClick={() => setShowDisableConfirm(true)}
                    className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 rounded-lg transition"
                  >
                    Disable Account
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded-lg transition"
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            </div>

            {/* Reviews */}
            <div className="md:col-span-2">
              <h2 className="text-2xl font-bold mb-4">My Reviews</h2>
              {reviews.length === 0 ? (
                <p className="text-gray-400">No reviews yet</p>
              ) : (
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <div key={review.review_id} className="bg-gray-800 rounded-lg p-6">
                      <div className="flex justify-between items-start mb-2">
                        <a
                          href={`/film/${review.film_id}`}
                          className="text-xl font-bold hover:text-primary-400"
                        >
                          {review.title}
                        </a>
                        <div className="text-yellow-400">
                          {'★'.repeat(review.rating)}
                          {'☆'.repeat(5 - review.rating)}
                        </div>
                      </div>
                      <p className="text-gray-400 text-sm mb-2">{review.release_year}</p>
                      {review.review_text && <p className="text-gray-300">{review.review_text}</p>}
                      <p className="text-gray-500 text-sm mt-2">
                        {new Date(review.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Profile;
