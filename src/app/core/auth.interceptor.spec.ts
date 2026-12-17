import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { ENVIRONMENT } from './environment.token';
import { DEV_ENV } from './test-env';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT, useValue: DEV_ENV },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  function signInReal(token = 'tok') {
    auth.login('alice', 'pw').subscribe();
    backend.expectOne('/api/login').flush({ token });
  }

  it('adds the bearer token to API requests', () => {
    signInReal('tok');
    http.get('/api/getUserData').subscribe();
    expect(backend.expectOne('/api/getUserData').request.headers.get('Authorization')).toBe(
      'Bearer tok',
    );
  });

  it('does not add the token to /login', () => {
    signInReal('tok');
    auth.login('bob', 'pw').subscribe();
    expect(backend.expectOne('/api/login').request.headers.has('Authorization')).toBe(false);
  });

  it('does not add the token to non-API requests', () => {
    signInReal('tok');
    http.get('/assets/x.json').subscribe();
    http.get('https://example.com/api/thing').subscribe();
    expect(backend.expectOne('/assets/x.json').request.headers.has('Authorization')).toBe(false);
    expect(
      backend.expectOne('https://example.com/api/thing').request.headers.has('Authorization'),
    ).toBe(false);
  });

  it('sends no Authorization header when there is no token', () => {
    http.get('/api/getUserData').subscribe({ error: () => {} });
    expect(backend.expectOne('/api/getUserData').request.headers.has('Authorization')).toBe(false);
  });

  it('on a 401 from an API request, clears the session and goes to /login as expired', () => {
    signInReal();
    let status = 0;
    http.get('/api/getUserData').subscribe({ error: (e) => (status = e.status) });
    backend.expectOne('/api/getUserData').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.sessionExpired()).toBe(true);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('treats a 401 from /login as wrong details, not an expired session', () => {
    auth.login('alice', 'wrong').subscribe({ error: () => {} });
    backend.expectOne('/api/login').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.sessionExpired()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('passes other errors through without signing out', () => {
    signInReal();
    let status = 0;
    http.get('/api/getUserData').subscribe({ error: (e) => (status = e.status) });
    backend.expectOne('/api/getUserData').flush(null, { status: 500, statusText: 'Server Error' });
    expect(status).toBe(500);
    expect(auth.isSignedIn()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});
