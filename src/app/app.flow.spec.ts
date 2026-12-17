import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Environment } from '../environments/environment.model';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';
import { ENVIRONMENT } from './core/environment.token';
import { DEV_ENV, PROD_ENV, SAMPLE_USER } from './core/test-env';
import { LOGIN_MESSAGES } from './login/login';

const REAL_USER = {
  username: 'alice',
  firstName: 'Alice',
  lastName: 'Smith',
  phoneNumber: '(555) 123-4567',
};

/**
 * Drives the real routes, screens, guard, and interceptor, with
 * HttpTestingController standing in for the backend.
 */
async function setup(env: Environment = DEV_ENV, url = '/login') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: ENVIRONMENT, useValue: env },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const backend = TestBed.inject(HttpTestingController);
  const router = TestBed.inject(Router);

  const root = () => harness.fixture.nativeElement as HTMLElement;
  const $ = <T extends Element = HTMLElement>(sel: string) =>
    root().querySelector<T & Element>(sel);
  const text = () => root().textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const settle = async () => {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  };
  const type = (sel: string, value: string) => {
    const input = $<HTMLInputElement>(sel)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  };
  const submit = async () => {
    $<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  };
  const signIn = async (username: string, password: string) => {
    type('#username', username);
    type('#password', password);
    await submit();
  };
  const path = () => router.url;

  return { harness, backend, router, $, text, settle, type, submit, signIn, path };
}

describe('Sign-in and user details flow', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  describe('Screen 1', () => {
    it('shows the heading, labelled fields, and button', async () => {
      const t = await setup();
      expect(t.$('h1')?.textContent).toBe('Sign in');
      expect(t.$('label[for=username]')?.textContent).toBe('Username');
      expect(t.$('label[for=password]')?.textContent).toBe('Password');
      expect(t.$('#password')?.getAttribute('type')).toBe('password');
      expect(t.$('button[type=submit]')?.textContent?.trim()).toBe('Sign in');
    });

    it('empty fields show validation messages and send nothing', async () => {
      const t = await setup();
      await t.submit();
      expect(t.text()).toContain(LOGIN_MESSAGES.usernameRequired);
      expect(t.text()).toContain(LOGIN_MESSAGES.passwordRequired);
      expect(t.$('#username')?.getAttribute('aria-invalid')).toBe('true');
      expect(t.$('#username')?.getAttribute('aria-describedby')).toBe('username-error');
      expect(document.activeElement).toBe(t.$('#username'));
      t.backend.expectNone(() => true);
      expect(t.path()).toBe('/login');
    });

    it('a missing password alone shows only the password message', async () => {
      const t = await setup();
      t.type('#username', 'alice');
      await t.submit();
      expect(t.text()).not.toContain(LOGIN_MESSAGES.usernameRequired);
      expect(t.text()).toContain(LOGIN_MESSAGES.passwordRequired);
      t.backend.expectNone(() => true);
    });

    it('test / test makes no backend calls and shows the sample data', async () => {
      const t = await setup(DEV_ENV);
      await t.signIn('test', 'test');
      await t.settle();
      t.backend.expectNone(() => true);
      expect(t.path()).toBe('/user');
      expect(t.text()).toContain('Your details');
      for (const value of Object.values(SAMPLE_USER)) {
        expect(t.text()).toContain(value);
      }
    });

    it('with testLogin set to null, test / test is sent to /login like any other sign-in', async () => {
      const t = await setup(PROD_ENV);
      await t.signIn('test', 'test');
      const req = t.backend.expectOne('/api/login');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ username: 'test', password: 'test' });
      req.flush(null, { status: 401, statusText: 'Unauthorized' });
      await t.settle();
      expect(t.path()).toBe('/login');
    });

    it('shows "Signing in…" while waiting and ignores repeat submissions', async () => {
      const t = await setup();
      await t.signIn('alice', 'pw');
      expect(t.$('button[type=submit]')?.textContent?.trim()).toBe('Signing in…');
      expect(t.$('button[type=submit]')?.getAttribute('aria-disabled')).toBe('true');
      await t.submit();
      await t.submit();
      const req = t.backend.expectOne('/api/login'); // exactly one request
      req.flush(null, { status: 401, statusText: 'Unauthorized' });
      await t.settle();
      expect(t.$('button[type=submit]')?.textContent?.trim()).toBe('Sign in');
    });

    it('a 401 from /login stays on Screen 1 with the wrong-details message', async () => {
      const t = await setup();
      await t.signIn('alice', 'wrong');
      t.backend.expectOne('/api/login').flush(null, { status: 401, statusText: 'Unauthorized' });
      await t.settle();
      expect(t.path()).toBe('/login');
      expect(t.$('[role=alert]')?.textContent?.trim()).toBe(LOGIN_MESSAGES.wrongDetails);
      expect(t.text()).not.toContain(LOGIN_MESSAGES.sessionExpired);
    });

    it('a server error shows the server message', async () => {
      const t = await setup();
      await t.signIn('alice', 'pw');
      t.backend.expectOne('/api/login').flush(null, { status: 500, statusText: 'Server Error' });
      await t.settle();
      expect(t.path()).toBe('/login');
      expect(t.$('[role=alert]')?.textContent?.trim()).toBe(LOGIN_MESSAGES.serverError);
    });

    it('an unreachable server shows the server message', async () => {
      const t = await setup();
      await t.signIn('alice', 'pw');
      t.backend.expectOne('/api/login').error(new ProgressEvent('error'), { status: 0 });
      await t.settle();
      expect(t.path()).toBe('/login');
      expect(t.$('[role=alert]')?.textContent?.trim()).toBe(LOGIN_MESSAGES.serverError);
    });

    it('never puts the username or password in the URL', async () => {
      const t = await setup();
      await t.signIn('alice', 's3cret');
      const req = t.backend.expectOne('/api/login');
      expect(req.request.urlWithParams).toBe('/api/login');
      req.flush({ token: 'tok-123' });
      await t.settle();
      t.backend.expectOne('/api/getUserData').flush(REAL_USER);
      await t.settle();
      for (const secret of ['alice', 's3cret', 'tok-123']) {
        expect(t.path()).not.toContain(secret);
      }
    });
  });

  describe('Screen 2', () => {
    async function signedInReal(env: Environment = DEV_ENV) {
      const t = await setup(env);
      await t.signIn('alice', 'pw');
      t.backend.expectOne('/api/login').flush({ token: 'tok-123' });
      await t.settle();
      return t;
    }

    it('a valid login opens Screen 2, and the data request carries the token', async () => {
      const t = await signedInReal();
      expect(t.path()).toBe('/user');
      expect(t.$('[role=status]')?.textContent).toContain('Loading');
      const req = t.backend.expectOne('/api/getUserData');
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.get('Authorization')).toBe('Bearer tok-123');
      req.flush(REAL_USER);
      await t.settle();
      expect(t.$('[role=status]')).toBeNull();
      const rows = Array.from(document.querySelectorAll('.row')).map((r) => [
        r.querySelector('dt')?.textContent?.trim(),
        r.querySelector('dd')?.textContent?.trim(),
      ]);
      expect(rows).toEqual([
        ['Username', 'alice'],
        ['First name', 'Alice'],
        ['Last name', 'Smith'],
        ['Phone number', '(555) 123-4567'],
      ]);
    });

    it('a 401 from /getUserData returns to Screen 1 with the expired message', async () => {
      const t = await signedInReal();
      t.backend
        .expectOne('/api/getUserData')
        .flush(null, { status: 401, statusText: 'Unauthorized' });
      await t.settle();
      await t.settle();
      expect(t.path()).toBe('/login');
      expect(t.$('[role=alert]')?.textContent?.trim()).toBe(LOGIN_MESSAGES.sessionExpired);

      // The session is gone: /user is blocked again.
      await t.harness.navigateByUrl('/user');
      expect(t.path()).toBe('/login');
    });

    it('another /getUserData error shows "Try again", which repeats the request', async () => {
      const t = await signedInReal();
      t.backend
        .expectOne('/api/getUserData')
        .flush(null, { status: 500, statusText: 'Server Error' });
      await t.settle();
      expect(t.path()).toBe('/user');
      expect(t.text()).toContain("Couldn't load your details.");
      const retry = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Try again',
      )!;
      expect(retry).toBeTruthy();

      retry.click();
      await t.settle();
      expect(t.$('[role=status]')?.textContent).toContain('Loading');
      const again = t.backend.expectOne('/api/getUserData');
      expect(again.request.headers.get('Authorization')).toBe('Bearer tok-123');
      again.flush(REAL_USER);
      await t.settle();
      expect(t.text()).toContain('Smith');
      expect(t.text()).not.toContain('Try again');
    });

    it('signing out returns to Screen 1 and blocks /user', async () => {
      const t = await signedInReal();
      t.backend.expectOne('/api/getUserData').flush(REAL_USER);
      await t.settle();
      const signOut = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Sign out',
      )!;
      signOut.click();
      await t.settle();
      expect(t.path()).toBe('/login');
      expect(t.text()).not.toContain(LOGIN_MESSAGES.sessionExpired);

      await t.harness.navigateByUrl('/user');
      expect(t.path()).toBe('/login');
      t.backend.expectNone('/api/getUserData');
    });
  });

  describe('Routing', () => {
    it('opening /user while signed out redirects to /login', async () => {
      const t = await setup(DEV_ENV, '/user');
      expect(t.path()).toBe('/login');
      expect(t.$('h1')?.textContent).toBe('Sign in');
      t.backend.expectNone(() => true);
    });

    it('unknown paths redirect to /login', async () => {
      const t = await setup(DEV_ENV, '/nope/nothing');
      expect(t.path()).toBe('/login');
    });
  });
});
