/**
 * SessionManager
 * Handles Access & Refresh token storage in SecureStorage / Keychain,
 * silent 401 refresh with single-retry logic, and offline-instant cold start.
 */

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  role: string;
  agency: string;
}

export interface SessionData {
  tokens: AuthTokens;
  user: UserProfile;
}

// In-Memory storage fallback for environments where SecureStore isn't native (or during automated Jest runs)
class StorageDriver {
  private memoryStore: Map<string, string> = new Map();

  async getItem(key: string): Promise<string | null> {
    try {
      // Dynamic require to use expo-secure-store if present
      const SecureStore = require('expo-secure-store');
      return await SecureStore.getItemAsync(key);
    } catch {
      return this.memoryStore.get(key) || null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    try {
      const SecureStore = require('expo-secure-store');
      await SecureStore.setItemAsync(key, value);
    } catch {
      this.memoryStore.set(key, value);
    }
  }

  async removeItem(key: string): Promise<void> {
    try {
      const SecureStore = require('expo-secure-store');
      await SecureStore.deleteItemAsync(key);
    } catch {
      this.memoryStore.delete(key);
    }
  }
}

export class SessionManager {
  private storage = new StorageDriver();
  private currentSession: SessionData | null = null;
  private isRefreshing = false;

  /**
   * Save session tokens and user profile securely in Keychain / KeyStore
   */
  async saveSession(session: SessionData): Promise<void> {
    this.currentSession = session;
    await this.storage.setItem('shramii_access_token', session.tokens.accessToken);
    await this.storage.setItem('shramii_refresh_token', session.tokens.refreshToken);
    await this.storage.setItem('shramii_user_profile', JSON.stringify(session.user));
  }

  /**
   * Cold Start Session Recovery (< 1.5s target, NO network blocking)
   */
  async loadSessionFromStorage(): Promise<SessionData | null> {
    try {
      const accessToken = await this.storage.getItem('shramii_access_token');
      const refreshToken = await this.storage.getItem('shramii_refresh_token');
      const userStr = await this.storage.getItem('shramii_user_profile');

      if (!accessToken || !refreshToken || !userStr) {
        this.currentSession = null;
        return null;
      }

      const user = JSON.parse(userStr) as UserProfile;
      this.currentSession = {
        tokens: { accessToken, refreshToken, expiresIn: 3600 },
        user
      };

      return this.currentSession;
    } catch {
      this.currentSession = null;
      return null;
    }
  }

  getSession(): SessionData | null {
    return this.currentSession;
  }

  getAccessToken(): string | null {
    return this.currentSession?.tokens.accessToken || null;
  }

  getRefreshToken(): string | null {
    return this.currentSession?.tokens.refreshToken || null;
  }

  /**
   * Perform Silent Refresh on HTTP 401
   */
  async silentRefresh(apiBaseUrl: string): Promise<string | null> {
    if (this.isRefreshing) {
      return null;
    }

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      await this.clearSession();
      return null;
    }

    this.isRefreshing = true;

    try {
      const response = await fetch(`${apiBaseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });

      if (!response.ok) {
        await this.clearSession();
        return null;
      }

      const data = await response.json();
      if (data.accessToken && this.currentSession) {
        this.currentSession.tokens.accessToken = data.accessToken;
        if (data.refreshToken) {
          this.currentSession.tokens.refreshToken = data.refreshToken;
        }
        await this.saveSession(this.currentSession);
        return data.accessToken;
      }

      await this.clearSession();
      return null;
    } catch {
      await this.clearSession();
      return null;
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * Clear session on forced logout
   */
  async clearSession(): Promise<void> {
    this.currentSession = null;
    await this.storage.removeItem('shramii_access_token');
    await this.storage.removeItem('shramii_refresh_token');
    await this.storage.removeItem('shramii_user_profile');
  }
}
