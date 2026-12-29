import {isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';

interface AdminStatusResponse {
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
}

interface AdminAuthResponse {
  token?: string;
  error?: string;
  needsSetup?: boolean;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsSetup?: boolean;
}

@Injectable({providedIn: 'root'})
export class AdminAuth {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  // Strictly in-memory session token (never persisted in localStorage/sessionStorage).
  private readonly tokenSignal = signal<string | null>(null);
  private readonly configuredSignal = signal<boolean>(false);
  private readonly envManagedSignal = signal<boolean>(false);
  private readonly statusLoadedSignal = signal<boolean>(false);

  readonly isAuthenticated = computed(() => this.tokenSignal() !== null);
  readonly isConfigured = this.configuredSignal.asReadonly();
  readonly isEnvManaged = this.envManagedSignal.asReadonly();
  readonly statusLoaded = this.statusLoadedSignal.asReadonly();

  async refreshStatus(): Promise<AdminStatusResponse> {
    if (!this.isBrowser) {
      return {configured: true, envManaged: false, authenticated: false};
    }

    try {
      const headers = this.buildAuthHeaders();
      const response = await fetch('/api/admin/status', {
        method: 'GET',
        headers,
        cache: 'no-store',
      });
      if (!response.ok) {
        this.statusLoadedSignal.set(true);
        return {
          configured: this.configuredSignal(),
          envManaged: this.envManagedSignal(),
          authenticated: false,
        };
      }

      const data = (await response.json()) as AdminStatusResponse;
      this.configuredSignal.set(Boolean(data.configured));
      this.envManagedSignal.set(Boolean(data.envManaged));
      if (!data.authenticated) {
        this.tokenSignal.set(null);
      }
      this.statusLoadedSignal.set(true);
      return data;
    } catch {
      this.statusLoadedSignal.set(true);
      return {
        configured: this.configuredSignal(),
        envManaged: this.envManagedSignal(),
        authenticated: this.isAuthenticated(),
      };
    }
  }

  async verifySession(): Promise<boolean> {
    if (!this.isBrowser) return false;
    const token = this.tokenSignal();
    if (!token) return false;

    try {
      const response = await fetch('/api/admin/me', {
        method: 'GET',
        headers: this.buildAuthHeaders(),
        cache: 'no-store',
      });
      if (!response.ok) {
        this.tokenSignal.set(null);
        return false;
      }
      return true;
    } catch {
      this.tokenSignal.set(null);
      return false;
    }
  }

  async setupAdminPassword(password: string): Promise<AuthActionResult> {
    if (!this.isBrowser) return {ok: false, error: 'Unavailable on server.'};

    try {
      const response = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({password}),
      });
      const data = (await response.json()) as AdminAuthResponse;
      if (!response.ok || !data.token) {
        await this.refreshStatus();
        return {
          ok: false,
          error: data.error || 'Could not save admin password.',
        };
      }

      this.tokenSignal.set(data.token);
      this.configuredSignal.set(true);
      return {ok: true};
    } catch {
      return {ok: false, error: 'Network error. Please try again.'};
    }
  }

  async login(password: string): Promise<AuthActionResult> {
    if (!this.isBrowser) return {ok: false, error: 'Unavailable on server.'};

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({password}),
      });
      const data = (await response.json()) as AdminAuthResponse;
      if (!response.ok || !data.token) {
        if (data.needsSetup) {
          this.configuredSignal.set(false);
        }
        return {
          ok: false,
          error: data.error || 'Incorrect admin password.',
          needsSetup: data.needsSetup,
        };
      }

      this.tokenSignal.set(data.token);
      this.configuredSignal.set(true);
      return {ok: true};
    } catch {
      return {ok: false, error: 'Network error. Please try again.'};
    }
  }

  async logout(): Promise<void> {
    if (!this.isBrowser) return;
    const token = this.tokenSignal();
    this.tokenSignal.set(null);

    if (!token) return;
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${token}`},
      });
    } catch {
      // Token is already cleared from memory.
    }
  }

  private buildAuthHeaders(): Record<string, string> {
    const token = this.tokenSignal();
    if (!token) return {};
    return {Authorization: `Bearer ${token}`};
  }
}
