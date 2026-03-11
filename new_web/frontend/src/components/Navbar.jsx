import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Navbar = () => {
  const { user, staff, logout } = useAuth();
  const displayUser = staff || user;
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/browse?search=${encodeURIComponent(searchQuery)}`);
      setSearchQuery('');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className="bg-gray-900 text-white shadow-lg sticky top-0 z-40">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="text-2xl font-bold text-primary-400 hover:text-primary-300 transition">
            MUBI
          </Link>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="flex-1 max-w-md mx-8">
            <input
              type="text"
              placeholder="Search films..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 rounded-lg bg-gray-800 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </form>

          {/* Navigation Links */}
          <div className="flex items-center space-x-6">
            <Link to="/" className="hover:text-primary-400 transition">
              Home
            </Link>
            <Link to="/browse" className="hover:text-primary-400 transition">
              Browse
            </Link>
            <Link to="/watchlist" className="hover:text-primary-400 transition">
              Watchlist
            </Link>
            <Link to="/history" className="hover:text-primary-400 transition">
              History
            </Link>
            
            {/* Staff Links */}
            {staff && (
              <>
                <Link to="/staff/dashboard" className="hover:text-primary-400 transition font-semibold">
                  📊 Dashboard
                </Link>
                {staff.department === 'Content' && (
                  <Link to="/staff/manage-movies" className="hover:text-primary-400 transition font-semibold">
                    🎬 Manage Movies
                  </Link>
                )}
              </>
            )}

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center space-x-2 hover:text-primary-400 transition"
              >
                <div className={`w-8 h-8 rounded-full ${staff ? 'bg-yellow-500' : 'bg-primary-500'} flex items-center justify-center font-bold`}>
                  {staff ? '★' : (user?.first_name?.[0] || 'U')}
                </div>
                <span>{staff?.name?.split(' ')[0] || user?.first_name || 'User'}</span>
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-gray-800 rounded-lg shadow-xl py-2">
                  {staff && (
                    <>
                      <div className="px-4 py-2 text-xs text-gray-400 border-b border-gray-700">
                        Staff: {staff.department}
                      </div>
                      <Link
                        to="/staff/dashboard"
                        className="block px-4 py-2 hover:bg-gray-700 transition"
                        onClick={() => setShowProfileMenu(false)}
                      >
                        📊 Dashboard
                      </Link>
                      {staff.department === 'Content' && (
                        <Link
                          to="/staff/manage-movies"
                          className="block px-4 py-2 hover:bg-gray-700 transition"
                          onClick={() => setShowProfileMenu(false)}
                        >
                          🎬 Manage Movies
                        </Link>
                      )}
                    </>
                  )}
                  {!staff && (
                    <Link
                      to="/profile"
                      className="block px-4 py-2 hover:bg-gray-700 transition"
                      onClick={() => setShowProfileMenu(false)}
                    >
                      Profile
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className="block w-full text-left px-4 py-2 hover:bg-gray-700 transition text-red-400"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
