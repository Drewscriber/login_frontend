# Implementation plan: login and user details app

Build a two-screen Angular front end. A user signs in on Screen 1, then sees
their username, first name, last name, and phone number on Screen 2.

This file is self-contained. Work through the steps in order, and tick each box
only once its "Check" passes.

## Scope

**Included:** both screens, sign-in logic, backend calls, automated tests.

**Not included:** the backend, registration, password reset, editing user data,
and staying signed in after a page refresh.

## Environment

These were installed with Homebrew on the development Mac:

- Angular CLI 22.3.1
- Node.js 26.15.0
- npm 11.21.3

## Confirm before connecting the real backend

Only the token is confirmed. The rest are assumptions, so keep them easy to
change. They don't block the build.

| Item | Value | Status |
|---|---|---|
| `/login` returns a token on success | Yes | Confirmed |
| Project name | `my-app` | Assumed |
| Backend address in development | `http://localhost:8080` | Assumed |
| `/login` method and field names | See "API contract" | Assumed |
| `/login` failure response | HTTP 401 | Assumed |
| `/getUserData` method, header, and field names | See "API contract" | Assumed |
| Backend address in production | Same site, under `/api` | Assumed |

## API contract

```text
POST /login
  Request:  { "username": "...", "password": "..." }
  Success:  200 { "token": "..." }
  Failure:  401

GET /getUserData
  Request:  Authorization: Bearer <token>
  Success:  200 { "username": "...", "firstName": "...",
                  "lastName": "...", "phoneNumber": "..." }
  Failure:  401 when the token is missing, expired, or invalid
```

The backend must work out the user from the token. It must not trust a username
sent by the browser.

## Behavior

### Sign-in flow

1. The user enters a username and password on Screen 1.
2. In development builds only, `test` / `test` skips `/login`, starts a sample
   session, and opens Screen 2.
3. Any other values are sent to `/login`.
4. On success, the token is kept in memory and Screen 2 opens.
5. On failure, the user stays on Screen 1 and sees an error.

### Screen 1: sign in (`/login`)

- Heading "Sign in", with username and password fields and a "Sign in" button.
- Both fields are required: "Enter your username", "Enter your password".
- While waiting, the button reads "Signing in…" and repeat submissions are
  ignored.

| Situation | Message |
|---|---|
| `/login` returns 401 | Username or password is incorrect |
| Server unreachable, or any other error | Couldn't reach the server. Try again. |
| Returned here because the token was rejected | Your session expired. Sign in again. |

### Screen 2: user details (`/user`)

- Heading "Your details", with a "Sign out" button.
- Shows Username, First name, Last name, and Phone number as label and value rows.
- Shows a loading state while the request runs.
- If the request fails for a reason other than 401, shows "Couldn't load your
  details." and a "Try again" button.
- The `test` session shows this sample data and makes no backend call:
  `test`, `Test`, `User`, `(555) 555-0100`.

### Appearance

A plain, centered card about 360px wide on a light neutral background, with thin
borders, rounded corners, and one dark primary button. It must work at phone
width. Use real labels, show a visible keyboard focus, and announce errors to
screen readers.

## Rules

- Keep the token in memory only. Don't use `localStorage` or `sessionStorage`.
- Never store or log the password.
- Never put the token, username, or password in a URL.
- The `test` / `test` shortcut and its sample data must not be in the production
  build.
- Use standalone components, signals, and reactive forms.

## Structure

File names can follow the Angular CLI's defaults if they differ.

```text
proxy.conf.json                  Forwards /api to the backend in development
src/environments/
  environment.ts                 Production: no test login
  environment.development.ts     Development: test login and sample data
src/app/
  app.config.ts                  Router, HTTP client, interceptor
  app.routes.ts                  /login, /user, redirects
  core/
    auth.service.ts              Sign in, sign out, session state
    auth.guard.ts                Sends signed-out users to /login
    auth.interceptor.ts          Adds the token, handles rejected tokens
    user.service.ts              Gets the user data
    user-data.model.ts           UserData type
  login/                         Screen 1
  user/                          Screen 2
```

## Steps

### 1. Create the project

- [ ] With this file in an otherwise empty folder, run this from that folder:

  ```bash
  ng new my-app --directory . --style=css --routing --ssr=false --defaults
  ```

- [ ] Add the environment files:

  ```bash
  ng generate environments
  ```

- [ ] Put `apiBaseUrl: '/api'` and a `testLogin` setting in both environment
  files. `testLogin` is `null` in production. In development it holds the test
  username, password, and sample user data.
- [ ] Create `proxy.conf.json` so `/api/login` reaches
  `http://localhost:8080/login`, with the `/api` prefix removed. Reference it as
  `proxyConfig` in the `serve` options in `angular.json`.

The `/api` prefix matters: `/login` is both a page in this app and a backend
endpoint, so forwarding `/login` directly would break the page.

**Check:** `ng build` succeeds and `ng serve` shows the starter page.

### 2. Build the sign-in logic

- [ ] `AuthService`: handles the test login, calls `/login`, and holds the
  session in a private signal. It records whether the session is real or a test.
- [ ] Route guard: lets signed-in users reach `/user` and redirects everyone
  else to `/login`.
- [ ] Interceptor: adds the `Authorization` header only to `apiBaseUrl` requests
  other than `/login`.
- [ ] Interceptor: on a 401 from those same requests, clears the session and goes
  to `/login` with the session expired message. A 401 from `/login` itself means
  wrong details, not an expired session.
- [ ] Routes: `/login`, guarded `/user`, and a redirect to `/login` for anything
  else.

**Check:** unit tests for the service, guard, and interceptor pass.

### 3. Build Screen 1

- [ ] Build the form, validation, waiting state, and messages described above.
- [ ] Go to `/user` after a successful sign-in.

**Check:** `test` / `test` reaches `/user` with no request to `/api/login`.

### 4. Build Screen 2

- [ ] `UserService`: returns sample data for a test session, otherwise calls
  `/getUserData`.
- [ ] Build the details, loading, error, and sign out behavior described above.
- [ ] Remove the starter page content, leaving only the router outlet.

**Check:** `test` / `test` shows the sample data, and signing out returns to
`/login` and blocks `/user`.

### 5. Complete the automated tests

Use Angular's HTTP testing tools to simulate the backend.

- [ ] `test` / `test` makes no backend calls.
- [ ] With `testLogin` set to `null`, `test` / `test` is sent to `/login` like
  any other sign-in.
- [ ] A valid login opens Screen 2, and the data request carries the token.
- [ ] A 401 from `/login` stays on Screen 1 with the correct message.
- [ ] A server error on Screen 1 shows the server message.
- [ ] Empty fields show validation messages and send nothing.
- [ ] A 401 from `/getUserData` returns to Screen 1 with the expired message.
- [ ] Another `/getUserData` error shows "Try again", which repeats the request.
- [ ] Opening `/user` while signed out redirects to `/login`.

**Check:** `ng test --watch=false` passes.

### 6. Verify the finished app

- [ ] `ng test --watch=false` passes and `ng build` succeeds.
- [ ] Click through both screens in a browser at desktop and phone widths, with
  no console errors.
- [ ] Search the production output in `dist/` for `555-0100`. There should be no
  matches, which shows the test data was left out.

## Done when

- Every box above is ticked.
- `test` / `test` works from start to finish in development.

## Afterward, with the real backend

- [ ] Compare the real responses with "API contract" and fix any differences.
- [ ] Test a valid login, a wrong password, and an expired token.
- [ ] Configure production hosting to forward `/api` to the backend, and to serve
  `index.html` for app pages such as `/user`.
- [ ] Use HTTPS in production.
