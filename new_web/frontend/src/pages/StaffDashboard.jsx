import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { staffAPI } from '../utils/api';

const StaffDashboard = () => {
  const navigate = useNavigate();
  const { staff, logout } = useAuth();
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!staff) {
      navigate('/login');
      return;
    }
    fetchDashboard();
  }, [staff, navigate]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const response = await staffAPI.getDashboard();
      // Backend returns: { department: "...", data: {...stats...} }
      // Axios wraps it in response.data, so we get: response.data = { department: "...", data: {...} }
      setDashboardData({
        department: response.data.department || staff?.department || 'Unknown',
        data: response.data.data
      });
    } catch (err) {
      setError('Failed to load dashboard');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-xl text-red-500 mb-4">{error}</p>
          <button
            onClick={fetchDashboard}
            className="text-primary-400 hover:text-primary-300"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 shadow-lg">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-primary-400">MUBI Staff Portal</h1>
              <p className="text-gray-400 text-sm">{dashboardData?.department} Department</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="font-semibold">{staff?.name}</p>
                <p className="text-sm text-gray-400">{staff?.role_title}</p>
              </div>
              <button
                onClick={handleLogout}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dashboard Content */}
      <div className="container mx-auto px-4 py-8">
        <h2 className="text-3xl font-bold mb-8">{dashboardData?.department} Dashboard</h2>

        {/* General Stats */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          <StatCard title="Total Users" value={dashboardData?.data?.total_users} />
          <StatCard title="Total Films" value={dashboardData?.data?.total_films} />
          <StatCard title="Total Reviews" value={dashboardData?.data?.total_reviews} />
          <StatCard title="Total Viewings" value={dashboardData?.data?.total_viewings} />
          <StatCard title="Active Subscriptions" value={dashboardData?.data?.active_subscriptions} />
        </div>

        {/* Department-Specific Data */}
        {renderDepartmentSpecificData(dashboardData)}
      </div>
    </div>
  );
};

const StatCard = ({ title, value }) => (
  <div className="bg-gray-800 rounded-lg p-6 shadow-lg">
    <h3 className="text-gray-400 text-sm mb-2">{title}</h3>
    <p className="text-3xl font-bold text-primary-400">{value || 0}</p>
  </div>
);

const renderDepartmentSpecificData = (dashboardData) => {
  if (!dashboardData || !dashboardData.data) return null;

  const department = dashboardData.department;
  const data = dashboardData.data;

  switch (department) {
    case 'HR':
      return (
        <>
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">Recent Users</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-700">
                    <th className="pb-2">Name</th>
                    <th className="pb-2">Email</th>
                    <th className="pb-2">Country</th>
                    <th className="pb-2">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_users?.map((user) => (
                    <tr key={user.user_id} className="border-b border-gray-700">
                      <td className="py-2">{user.first_name} {user.last_name}</td>
                      <td className="py-2">{user.email}</td>
                      <td className="py-2">{user.country_code}</td>
                      <td className="py-2">{new Date(user.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4">Users by Country</h3>
            <div className="space-y-2">
              {data.users_by_country?.map((item) => (
                <div key={item.country_code} className="flex justify-between">
                  <span>{item.country_code}</span>
                  <span className="font-bold">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    case 'Content':
      return (
        <>
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">Most Watched Films</h3>
            <div className="space-y-2">
              {data.most_watched_films?.map((film) => (
                <div key={film.film_id} className="flex justify-between">
                  <span>{film.title} ({film.release_year})</span>
                  <span className="font-bold">{film.view_count} views</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4">Films by Genre</h3>
            <div className="space-y-2">
              {data.films_by_genre?.map((item) => (
                <div key={item.name} className="flex justify-between">
                  <span>{item.name}</span>
                  <span className="font-bold">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    case 'Data & Analytics':
      return (
        <>
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">Top Rated Films</h3>
            <div className="space-y-2">
              {data.top_rated_films?.map((film) => (
                <div key={film.film_id} className="flex justify-between">
                  <span>{film.title}</span>
                  <span className="font-bold text-yellow-400">
                    ★ {parseFloat(film.avg_rating).toFixed(1)} ({film.review_count} reviews)
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4">Device Usage</h3>
            <div className="space-y-2">
              {data.device_usage?.map((item) => (
                <div key={item.device_type} className="flex justify-between">
                  <span>{item.device_type}</span>
                  <span className="font-bold">{item.view_count} views</span>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    case 'Customer Service':
      return (
        <>
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">Active Users (Last 7 Days)</h3>
            <p className="text-4xl font-bold text-primary-400">{data.active_users_7days}</p>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4">Users Without Subscription</h3>
            <div className="space-y-2">
              {data.users_without_subscription?.map((user) => (
                <div key={user.user_id} className="flex justify-between">
                  <span>{user.first_name} {user.last_name}</span>
                  <span className="text-gray-400 text-sm">{user.email}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    case 'Marketing':
      return (
        <>
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">Engagement Rate</h3>
            <p className="text-4xl font-bold text-primary-400">{data.engagement_rate}%</p>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4">Popular Genres</h3>
            <div className="space-y-2">
              {data.popular_genres?.map((item) => (
                <div key={item.name} className="flex justify-between">
                  <span>{item.name}</span>
                  <span className="font-bold">{item.view_count} views</span>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    case 'Finance':
      return (
        <>
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">Revenue by Month</h3>
            <div className="space-y-2">
              {data.revenue_by_month?.map((item) => (
                <div key={item.month} className="flex justify-between">
                  <span>{item.month}</span>
                  <span className="font-bold text-green-400">
                    ${parseFloat(item.total_revenue).toFixed(2)} ({item.subscription_count} subs)
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4">Subscription Status</h3>
            <div className="space-y-2">
              {data.subscription_status?.map((item) => (
                <div key={item.status} className="flex justify-between">
                  <span className="capitalize">{item.status}</span>
                  <span className="font-bold">
                    {item.count} (${parseFloat(item.total_value).toFixed(2)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    default:
      return null;
  }
};

export default StaffDashboard;
