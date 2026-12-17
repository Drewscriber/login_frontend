import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, of, tap } from 'rxjs';
import { ENVIRONMENT } from './environment.token';
import { UserData } from './user-data.model';

/** A signed-in session. The token lives in memory only, never in web storage. */
export type Session =
  | { readonly kind: 'real'; readonly token: string }
  | { readonly kind: 'test'; readonly userData: UserData };

interface LoginResponse {
  token: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly env = inject(ENVIRONMENT);

  private readonly session = signal<Session | null>(null);
  private readonly expired = signal(false);

  readonly isSignedIn = computed(() => this.session() !== null);
  readonly isTestSession = computed(() => this.session()?.kind === 'test');
  /** Bearer token for a real session; null for no session or a test session. */
  readonly token = computed(() => {
    const s = this.session();
    return s?.kind === 'real' ? s.token : null;
  });
  /** Sample data for a test session; null otherwise. */
  readonly testUserData = computed(() => {
    const s = this.session();
    return s?.kind === 'test' ? s.userData : null;
  });
  /** True after the backend rejected the token, until the next sign-in attempt. */
  readonly sessionExpired = this.expired.asReadonly();

  get loginUrl(): string {
    return `${this.env.apiBaseUrl}/login`;
  }

  /**
   * Signs in. Emits once on success. Errors with the HttpErrorResponse on failure.
   * The password is only sent in the request body; it is never stored or logged.
   */
  login(username: string, password: string): Observable<void> {
    this.expired.set(false);
    const testLogin = this.env.testLogin;
    if (testLogin && username === testLogin.username && password === testLogin.password) {
      this.session.set({ kind: 'test', userData: testLogin.userData });
      return of(undefined);
    }
    return this.http.post<LoginResponse>(this.loginUrl, { username, password }).pipe(
      tap((res) => this.session.set({ kind: 'real', token: res.token })),
      map(() => undefined),
    );
  }

  logout(): void {
    this.session.set(null);
    this.expired.set(false);
  }

  /** Called when the backend rejects the token. */
  expireSession(): void {
    this.session.set(null);
    this.expired.set(true);
  }
}
