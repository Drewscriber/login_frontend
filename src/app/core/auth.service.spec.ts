import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Environment } from '../../environments/environment.model';
import { AuthService } from './auth.service';
import { ENVIRONMENT } from './environment.token';
import { DEV_ENV, PROD_ENV, SAMPLE_USER } from './test-env';

function setup(env: Environment) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: ENVIRONMENT, useValue: env },
    ],
  });
  return { auth: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController) };
}

describe('AuthService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('starts signed out', () => {
    const { auth } = setup(DEV_ENV);
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.token()).toBeNull();
  });

  it('test / test starts a test session without calling the backend', () => {
    const { auth, http } = setup(DEV_ENV);
    let done = false;
    auth.login('test', 'test').subscribe(() => (done = true));
    expect(done).toBe(true);
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.isTestSession()).toBe(true);
    expect(auth.token()).toBeNull();
    expect(auth.testUserData()).toEqual(SAMPLE_USER);
    http.expectNone(() => true);
  });

  it('sends test / test to /login when testLogin is null', () => {
    const { auth, http } = setup(PROD_ENV);
    auth.login('test', 'test').subscribe();
    const req = http.expectOne('/api/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'test', password: 'test' });
    req.flush({ token: 'tok' });
    expect(auth.isTestSession()).toBe(false);
    expect(auth.token()).toBe('tok');
  });

  it('a successful /login keeps the token as a real session', () => {
    const { auth, http } = setup(DEV_ENV);
    auth.login('alice', 'pw').subscribe();
    http.expectOne({ method: 'POST', url: '/api/login' }).flush({ token: 'abc' });
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.isTestSession()).toBe(false);
    expect(auth.token()).toBe('abc');
  });

  it('a failed /login leaves the user signed out and errors', () => {
    const { auth, http } = setup(DEV_ENV);
    let status = 0;
    auth.login('alice', 'wrong').subscribe({ error: (e) => (status = e.status) });
    http.expectOne('/api/login').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(auth.isSignedIn()).toBe(false);
  });

  it('does not keep the session in web storage', () => {
    const { auth, http } = setup(DEV_ENV);
    auth.login('alice', 'pw').subscribe();
    http.expectOne('/api/login').flush({ token: 'abc' });
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('logout clears the session', () => {
    const { auth } = setup(DEV_ENV);
    auth.login('test', 'test').subscribe();
    auth.logout();
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.sessionExpired()).toBe(false);
  });

  it('expireSession clears the session and flags it as expired until the next sign-in', () => {
    const { auth } = setup(DEV_ENV);
    auth.login('test', 'test').subscribe();
    auth.expireSession();
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.sessionExpired()).toBe(true);
    auth.login('test', 'test').subscribe();
    expect(auth.sessionExpired()).toBe(false);
  });
});
