import { create } from 'zustand';
import type { UserDto } from '@repo/contracts';

export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';
type AuthState = {
  status: AuthStatus;
  user: UserDto | null;
  accessToken: string | null;
  setSession: (accessToken: string, user: UserDto) => void;
  clearSession: () => void;
  setUnknown: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: 'unknown', user: null, accessToken: null,
  setSession: (accessToken, user) => set({ status: 'authenticated', accessToken, user }),
  clearSession: () => set({ status: 'anonymous', accessToken: null, user: null }),
  setUnknown: () => set({ status: 'unknown' }),
}));
