import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import type { User } from '../api/types';

const TOKEN_KEY = 'vns.auth.token';
const USER_KEY = 'vns.auth.user';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

async function isSecureStorageAvailable(): Promise<boolean> {
  if (typeof SecureStore.isAvailableAsync === 'function') {
    return SecureStore.isAvailableAsync();
  }
  return true;
}

interface AuthState {
  token: string | null;
  user: User | null;
  /** True once the persisted session has been read from secure storage. */
  hydrated: boolean;
  login: (token: string, user: User) => Promise<void>;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  hydrated: false,

  login: async (token, user) => {
    const available = await isSecureStorageAvailable();
    if (!available) {
      throw new Error('Secure storage is not available on this platform.');
    }

    const [tokenResult, userResult] = await Promise.allSettled([
      SecureStore.setItemAsync(TOKEN_KEY, token, SECURE_STORE_OPTIONS),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(user), SECURE_STORE_OPTIONS),
    ]);

    if (tokenResult.status === 'rejected' || userResult.status === 'rejected') {
      // Roll back any partial write so secure storage never retains an orphan token.
      await Promise.allSettled([
        SecureStore.deleteItemAsync(TOKEN_KEY),
        SecureStore.deleteItemAsync(USER_KEY),
      ]);
      const reason =
        tokenResult.status === 'rejected'
          ? tokenResult.reason
          : userResult.status === 'rejected'
            ? userResult.reason
            : new Error('Failed to save session to secure storage.');
      throw reason instanceof Error ? reason : new Error(String(reason));
    }

    set({ token, user });
  },

  logout: async () => {
    const available = await isSecureStorageAvailable();
    if (!available) {
      set({ token: null, user: null });
      return;
    }

    const [tokenResult] = await Promise.allSettled([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);

    if (tokenResult.status === 'rejected') {
      const reason = tokenResult.reason;
      throw reason instanceof Error
        ? reason
        : new Error('Failed to clear session from secure storage.');
    }

    set({ token: null, user: null });
  },

  hydrate: async () => {
    try {
      const available = await isSecureStorageAvailable();
      if (!available) {
        set({ token: null, user: null, hydrated: true });
        return;
      }
      const [token, userRaw] = await Promise.all([
        SecureStore.getItemAsync(TOKEN_KEY),
        SecureStore.getItemAsync(USER_KEY),
      ]);
      const user = userRaw ? (JSON.parse(userRaw) as User) : null;
      set({ token: token ?? null, user: token ? user : null, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
}));
