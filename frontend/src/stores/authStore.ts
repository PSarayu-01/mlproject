import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { authApi } from '../services/api';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  mfa_enabled: boolean;
  specialty?: string;
  license_number?: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  mfaRequired: boolean;
  mfaPendingEmail: string | null;
  mfaPendingPassword: string | null;
  
  login: (email: string, password: string, mfaCode?: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  setMFARequired: (email: string, password: string) => void;
  clearMFARequired: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  mfaRequired: false,
  mfaPendingEmail: null,
  mfaPendingPassword: null,
  
  login: async (email: string, password: string, mfaCode?: string) => {
    try {
      const response = await authApi.login({ email, password, mfa_code: mfaCode });
      const { access_token, refresh_token, user } = response.data;
      
      await SecureStore.setItemAsync('accessToken', access_token);
      await SecureStore.setItemAsync('refreshToken', refresh_token);
      
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        mfaRequired: false,
        mfaPendingEmail: null,
        mfaPendingPassword: null,
      });
    } catch (error: any) {
      if (error.response?.headers?.['x-mfa-required'] === 'true' ||
          error.response?.data?.detail === 'MFA code required') {
        set({
          mfaRequired: true,
          mfaPendingEmail: email,
          mfaPendingPassword: password,
        });
        throw new Error('MFA_REQUIRED');
      }
      throw error;
    }
  },
  
  register: async (data: any) => {
    await authApi.register(data);
  },
  
  logout: async () => {
    await SecureStore.deleteItemAsync('accessToken');
    await SecureStore.deleteItemAsync('refreshToken');
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      mfaRequired: false,
      mfaPendingEmail: null,
      mfaPendingPassword: null,
    });
  },
  
  loadUser: async () => {
    try {
      const token = await SecureStore.getItemAsync('accessToken');
      if (!token) {
        set({ isLoading: false });
        return;
      }
      
      const response = await authApi.getMe();
      set({
        user: response.data,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      await SecureStore.deleteItemAsync('accessToken');
      await SecureStore.deleteItemAsync('refreshToken');
      set({ isLoading: false });
    }
  },
  
  setMFARequired: (email: string, password: string) => {
    set({
      mfaRequired: true,
      mfaPendingEmail: email,
      mfaPendingPassword: password,
    });
  },
  
  clearMFARequired: () => {
    set({
      mfaRequired: false,
      mfaPendingEmail: null,
      mfaPendingPassword: null,
    });
  },
}));
