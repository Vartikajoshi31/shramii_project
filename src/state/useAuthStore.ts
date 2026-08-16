import { create } from 'zustand';
import { SessionManager, SessionData } from '../core/auth/SessionManager';

interface AuthState {
  sessionManager: SessionManager;
  session: SessionData | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  language: 'en' | 'hi';
  
  // Actions
  initializeSession: () => Promise<void>;
  login: (phone: string, otp: string) => Promise<boolean>;
  logout: () => Promise<void>;
  setLanguage: (lang: 'en' | 'hi') => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => {
  const sessionManager = new SessionManager();

  return {
    sessionManager,
    session: null,
    isAuthenticated: false,
    isLoading: true,
    error: null,
    language: 'en',

    initializeSession: async () => {
      set({ isLoading: true, error: null });
      const session = await sessionManager.loadSessionFromStorage();
      set({
        session,
        isAuthenticated: Boolean(session),
        isLoading: false,
      });
    },

    login: async (phone: string, otp: string) => {
      set({ isLoading: true, error: null });

      // Handle explicit OTP requirements from prompt
      if (otp === '000000') {
        set({
          isLoading: false,
          error: 'Authentication failed (HTTP 422 Unprocessable Entity). Invalid OTP credentials.',
        });
        return false;
      }

      if (otp === '123456') {
        const mockSession: SessionData = {
          tokens: {
            accessToken: `access_token_${Date.now()}`,
            refreshToken: `refresh_token_${Date.now()}`,
            expiresIn: 3600,
          },
          user: {
            id: 'g_101',
            name: 'Rajesh Kumar',
            phone: phone || '+919876543210',
            role: 'Guard',
            agency: 'Shramii Security Services India Pvt Ltd',
          },
        };

        await sessionManager.saveSession(mockSession);
        set({
          session: mockSession,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        return true;
      }

      set({
        isLoading: false,
        error: 'Invalid OTP code. Enter 123456 for success or 000000 for failure.',
      });
      return false;
    },

    logout: async () => {
      await get().sessionManager.clearSession();
      set({
        session: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      });
    },

    setLanguage: (lang: 'en' | 'hi') => {
      set({ language: lang });
    },

    clearError: () => set({ error: null }),
  };
});
