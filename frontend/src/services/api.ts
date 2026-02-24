import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'https://oncai-decision.preview.emergentagent.com';

// Storage adapter for cross-platform compatibility
const storage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      return AsyncStorage.getItem(key);
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(key, value);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  },
  deleteItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      await AsyncStorage.removeItem(key);
    } else {
      await SecureStore.deleteItemAsync(key);
    }
  },
};

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await storage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.log('Error getting token:', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = await storage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/api/auth/refresh`, {
            refresh_token: refreshToken,
          });
          
          const { access_token } = response.data;
          await storage.setItem('accessToken', access_token);
          
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Clear tokens and redirect to login
        await storage.deleteItem('accessToken');
        await storage.deleteItem('refreshToken');
      }
    }
    
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  register: (data: {
    email: string;
    password: string;
    name: string;
    role: string;
    specialty?: string;
    license_number?: string;
  }) => api.post('/auth/register', data),
  
  login: (data: { email: string; password: string; mfa_code?: string }) =>
    api.post('/auth/login', data),
  
  getMe: () => api.get('/auth/me'),
  
  setupMFA: () => api.post('/auth/mfa/setup'),
  
  verifyMFA: (code: string) => api.post(`/auth/mfa/verify?code=${code}`),
  
  disableMFA: (code: string) => api.post(`/auth/mfa/disable?code=${code}`),
};

// Patient API
export const patientApi = {
  create: (data: {
    name: string;
    age: number;
    sex: string;
    weight: number;
    height: number;
    pulse_rate: number;
    respiratory_rate: number;
    bp: string;
    diagnosis: string;
    stage?: string;
    mutation?: string;
    notes?: string;
  }) => api.post('/patients', data),
  
  getAll: (skip = 0, limit = 100) =>
    api.get(`/patients?skip=${skip}&limit=${limit}`),
  
  getOne: (id: string) => api.get(`/patients/${id}`),
  
  update: (id: string, data: any) => api.put(`/patients/${id}`, data),
  
  delete: (id: string) => api.delete(`/patients/${id}`),
};

// Prediction API
export const predictionApi = {
  predict: (patientId: string) =>
    api.post('/predict', { patient_id: patientId }),
  
  getAll: (patientId?: string, skip = 0, limit = 100) => {
    let url = `/predictions?skip=${skip}&limit=${limit}`;
    if (patientId) url += `&patient_id=${patientId}`;
    return api.get(url);
  },
  
  getOne: (id: string) => api.get(`/predictions/${id}`),
};

// Drug API
export const drugApi = {
  getAll: (cancerType?: string) => {
    let url = '/drugs';
    if (cancerType) url += `?cancer_type=${encodeURIComponent(cancerType)}`;
    return api.get(url);
  },
  
  getOne: (name: string) => api.get(`/drugs/${encodeURIComponent(name)}`),
};

// Model API
export const modelApi = {
  getInfo: () => api.get('/model/info'),
  getDiagnoses: () => api.get('/model/diagnoses'),
};

// Admin API
export const adminApi = {
  getUsers: () => api.get('/admin/users'),
  getStats: () => api.get('/admin/stats'),
  deactivateUser: (id: string) => api.put(`/admin/users/${id}/deactivate`),
  activateUser: (id: string) => api.put(`/admin/users/${id}/activate`),
};

export default api;
