import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// API methods
export const reportsApi = {
  // Get reports near a location
  getNearby: (latitude, longitude, radius = 5, filters = {}) => {
    return apiClient.get('/reports/nearby', {
      params: {
        lat: latitude,
        lng: longitude,
        radius,
        ...filters,
      },
    });
  },

  // Get heatmap data
  getHeatmap: (zoom, bounds) => {
    return apiClient.get('/reports/heatmap', {
      params: { zoom, ...bounds },
    });
  },

  // Get single report
  getById: (id) => {
    return apiClient.get(`/reports/${id}`);
  },

  // Create new report
  create: async (formData) => {
    return apiClient.post('/reports', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  // Verify a report
  verify: (id, verificationType = 'confirm', comment = '') => {
    return apiClient.post(`/reports/${id}/verify`, {
      verificationType,
      comment,
    });
  },

  // Update report status
  updateStatus: (id, status, resolutionNotes = '') => {
    return apiClient.patch(`/reports/${id}/status`, {
      status,
      resolutionNotes,
    });
  },

  // Delete report
  delete: (id) => {
    return apiClient.delete(`/reports/${id}`);
  },
};

export const usersApi = {
  // Get user profile
  getProfile: () => {
    return apiClient.get('/users/profile');
  },

  // Login (placeholder)
  login: async (email, password) => {
    const response = await apiClient.post('/auth/login', { email, password });
    if (response.data.token) {
      localStorage.setItem('auth_token', response.data.token);
    }
    return response;
  },

  // Register (placeholder)
  register: async (userData) => {
    const response = await apiClient.post('/auth/register', userData);
    if (response.data.token) {
      localStorage.setItem('auth_token', response.data.token);
    }
    return response;
  },

  // Logout
  logout: () => {
    localStorage.removeItem('auth_token');
  },
};

export default apiClient;
