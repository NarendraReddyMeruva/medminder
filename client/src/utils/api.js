const API_URL = 'https://medminder-xbst.onrender.com/api';

export const getAuthToken = () => localStorage.getItem('token');
export const setAuthToken = (token) => localStorage.setItem('token', token);
export const clearAuthToken = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
};

// Simple fetcher helper with intercepts
export const apiRequest = async (endpoint, options = {}) => {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  // Handle form data automatically
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
    config.body = options.body;
  } else if (options.body) {
    config.body = JSON.stringify(options.body);
  }

  const response = await fetch(`${API_URL}${endpoint}`, config);

  // If unauthorized, attempt to use refresh token once
  if (response.status === 403 || response.status === 401) {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_URL}/auth/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        });

        if (refreshResponse.ok) {
          const refreshData = await refreshResponse.json();
          setAuthToken(refreshData.token);
          
          // Retry original request
          headers['Authorization'] = `Bearer ${refreshData.token}`;
          if (options.body && !(options.body instanceof FormData)) {
            config.body = JSON.stringify(options.body);
          }
          const retryResponse = await fetch(`${API_URL}${endpoint}`, config);
          if (retryResponse.ok) return await retryResponse.json();
        }
      } catch (err) {
        console.error('Session refresh failed:', err);
      }
    }
    
    // If refreshing fails or doesn't exist
    clearAuthToken();
    if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
      window.location.href = '/login?expired=true';
    }
    throw new Error('Session expired. Please log in again.');
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong');
  }

  return data;
};
