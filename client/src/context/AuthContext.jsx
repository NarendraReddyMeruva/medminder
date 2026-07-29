import React, { createContext, useState, useEffect, useContext } from 'react';
import { apiRequest, setAuthToken, clearAuthToken, getAuthToken } from '../utils/api';
import { io } from 'socket.io-client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);

  // Check if user has token and load profile
  useEffect(() => {
    const initializeAuth = async () => {
      const token = getAuthToken();
      if (token) {
        try {
          const profileData = await apiRequest('/auth/profile');
          setUser(profileData);
          connectSocket(profileData._id);
        } catch (err) {
          console.error('Failed to load profile on mount:', err);
          clearAuthToken();
          setUser(null);
        }
      }
      setLoading(false);
    };

    initializeAuth();

    return () => {
      if (socket) socket.disconnect();
    };
  }, []);

  // Connect Socket.io client
  const connectSocket = (userId) => {
    const newSocket = io('/', {
      transports: ['websocket'],
      autoConnect: true
    });

    newSocket.on('connect', () => {
      console.log('Socket client connected to server');
      newSocket.emit('authenticate', userId);
    });

    // Listen for pill reminders
    newSocket.on('pill_reminder', (data) => {
      console.log('Pill Reminder Socket Recv:', data);
      addNotification({
        id: Date.now(),
        type: 'reminder',
        message: data.message,
        details: data.doseLog,
        time: new Date()
      });
    });

    // Listen for family alerts
    newSocket.on('family_alert', (data) => {
      console.log('Caregiver Notification Recv:', data);
      addNotification({
        id: Date.now(),
        type: 'family',
        message: `ALERT: ${data.patientName} missed their dose of ${data.medicineName} (${data.dosage}).`,
        details: data,
        time: new Date()
      });
    });

    // Listen for refill low stock alerts
    newSocket.on('refill_alert', (data) => {
      console.log('Low Stock Alert Recv:', data);
      addNotification({
        id: Date.now(),
        type: 'refill',
        message: data.message,
        details: data,
        time: new Date()
      });
    });

    setSocket(newSocket);
  };

  const addNotification = (notif) => {
    setNotifications((prev) => [notif, ...prev].slice(0, 50)); // cap at 50 notifications
  };

  const clearNotification = (id) => {
    setNotifications((prev) => prev.filter(n => n.id !== id));
  };

  // LOGIN STEP 1: CREDENTIALS CHECK
  const login = async (email, password) => {
    const response = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    return response; // { requiresOTP: true, email }
  };

  // LOGIN STEP 2: VERIFY EMAIL OTP
  const verifyOtp = async (email, otp) => {
    const data = await apiRequest('/auth/verify-otp', {
      method: 'POST',
      body: { email, otp }
    });

    // Save tokens
    setAuthToken(data.token);
    localStorage.setItem('refreshToken', data.refreshToken);
    setUser(data.user);

    // Initialize socket connection
    connectSocket(data.user.id);
    return data.user;
  };

  // REGISTER
  const register = async (name, email, password, phone, role, timezone) => {
    const response = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password, phone, role, timezone }
    });
    return response;
  };

  // FORGOT PASSWORD
  const forgotPassword = async (email) => {
    const response = await apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: { email }
    });
    return response;
  };

  // VERIFY FORGOT OTP
  const verifyForgotOtp = async (email, otp) => {
    const response = await apiRequest('/auth/verify-forgot-otp', {
      method: 'POST',
      body: { email, otp }
    });
    return response;
  };

  // RESET PASSWORD
  const resetPassword = async (email, password) => {
    const response = await apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { email, password }
    });
    return response;
  };

  // LOGOUT
  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error:', err);
    }
    clearAuthToken();
    setUser(null);
    if (socket) {
      socket.disconnect();
      setSocket(null);
    }
    setNotifications([]);
  };

  // UPDATE PROFILE
  const updateProfile = async (profileData) => {
    const response = await apiRequest('/auth/profile', {
      method: 'PUT',
      body: profileData
    });
    setUser(response.user);
    return response.user;
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      login,
      verifyOtp,
      register,
      forgotPassword,
      verifyForgotOtp,
      resetPassword,
      logout,
      updateProfile,
      notifications,
      clearNotification,
      socket
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
