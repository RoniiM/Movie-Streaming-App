import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, staffAPI } from '../utils/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [staff, setStaff] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user or staff is logged in on mount
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    const storedStaff = localStorage.getItem('staff');

    if (token) {
      try {
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        } else if (storedStaff) {
          setStaff(JSON.parse(storedStaff));
        }
      } catch (error) {
        console.error('Error parsing stored data:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('staff');
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    // Clear any existing tokens before user login
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('staff');
    
    const response = await authAPI.login({ email, password });
    const { user, token } = response.data;

    localStorage.setItem('token', token);
    
    // Check if it's a staff member
    if (user.isStaff) {
      localStorage.setItem('staff', JSON.stringify(user));
      setStaff(user);
      setUser(null);
    } else {
      localStorage.setItem('user', JSON.stringify(user));
      setUser(user);
      setStaff(null);
    }

    return response.data;
  };

  const signup = async (userData) => {
    const response = await authAPI.signup(userData);
    const { user, token } = response.data;

    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    setUser(user);

    return response.data;
  };

  const staffLogin = async (email, password) => {
    // Clear any existing tokens before staff login
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('staff');
    
    const response = await staffAPI.login({ email, password });
    const { staff, token } = response.data;

    localStorage.setItem('token', token);
    localStorage.setItem('staff', JSON.stringify(staff));
    setStaff(staff);

    return response.data;
  };

  const logout = async () => {
    try {
      if (staff) {
        await staffAPI.logout();
      } else {
        await authAPI.logout();
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('staff');
      setUser(null);
      setStaff(null);
    }
  };

  const value = {
    user,
    staff,
    loading,
    login,
    signup,
    staffLogin,
    logout,
    isStaff: !!staff,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
