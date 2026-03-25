import { create } from 'zustand';
import { api } from '@/lib/api';
import type { User, AuthResponse } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;

  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; firstName: string; lastName: string }) => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
  updateUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: localStorage.getItem('approbear_token'),
  isLoading: true,
  isAuthenticated: false,

  login: async (email, password) => {
    const res = await api.post<AuthResponse>('/auth/login', { email, password });
    localStorage.setItem('approbear_token', res.token);
    set({ user: res.user, token: res.token, isAuthenticated: true, isLoading: false });
  },

  register: async (data) => {
    const res = await api.post<AuthResponse>('/auth/register', data);
    localStorage.setItem('approbear_token', res.token);
    set({ user: res.user, token: res.token, isAuthenticated: true, isLoading: false });
  },

  logout: () => {
    localStorage.removeItem('approbear_token');
    set({ user: null, token: null, isAuthenticated: false, isLoading: false });
  },

  loadUser: async () => {
    const token = get().token;
    if (!token) {
      set({ isLoading: false });
      return;
    }
    try {
      const res = await api.get<{ user: User }>('/auth/me');
      set({ user: res.user, isAuthenticated: true, isLoading: false });
    } catch {
      localStorage.removeItem('approbear_token');
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  },

  updateUser: (user) => set({ user }),
}));
