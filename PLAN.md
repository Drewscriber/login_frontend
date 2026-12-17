# Implementation plan: login and user details app

Build a three-screen Angular front end. A user signs in on Screen 1, then sees
their username, first name, last name, and phone number on Screen 2. From
Screen 1, an "Add user" button opens Screen 3, where a new user is created with
those same details.

The app will ship as a Docker image deployed to AWS. See "Deployment".

This file is self-contained. Work through the steps in order, and tick each box
only once its "Check" passes.

## Scope

**Included:** all three screens, sign-in logic, creating users, backend calls,
automated tests.

**Not included:** the backend, password reset, editing or deleting users, and
staying signed in after a page refresh. The Docker image and deployment are
planned later; see "Deployment".

## Environment

These were installed with Homebrew on the development Mac:

- Angular CLI 22.3.1
- Node.js 26.15.0
- npm 11.21.3

## Confirm before connecting the real backend

Items marked "Assumed" aren't confirmed yet, so keep them easy to change. They
don't block the build.

| Item | Value | Status |
|---|---|---|
| `/login` returns a token on success | Yes | Confirmed |
| Project name | `my-app` | Assumed |
| Backend address in development | `http://localhost:8080` | Assumed |
| `/login` method and field names | See "API contract" | Assumed |
| `/login` failure response | HTTP 401 | Assumed |
| `/getUserData` method, header, and field names | See "API contract" | Assumed |
| Backend address in production | Same site, under `/api` | Assumed |
| `/createUser` method, field names, and responses | See "API contract" | Assumed |
| Create user also sets a password | Yes, so the new user can sign in | Confirmed |
| Anyone can create a user without signing in | Yes, the button is on Screen 1 | Confirmed |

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

POST /createUser
  Request:  { "username": "...", "password": "...", "firstName": "...",
              "lastName": "...", "phoneNumber": "..." }
  Success:  201
  Failure:  409 when the username is taken
            400 when a field is missing or invalid
```

The backend must work out the user from the token. It must not trust a username
sent by the browser.

`/createUser` is public, like `/login`. It sends no token, and the backend must
validate every field itself rather than relying on the browser's checks.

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
- Below the form, a secondary "Add user" button that opens Screen 3.
- Both fields are required: "Enter your username", "Enter your password".
- While waiting, the button reads "Signing in…" and repeat submissions are
  ignored.

| Situation | Message |
|---|---|
| `/login` returns 401 | Username or password is incorrect |
| Server unreachable, or any other error | Couldn't reach the server. Try again. |
| Returned here because the token was rejected | Your session expired. Sign in again. |
| Returned here after creating a user | User created. You can sign in now. |

The "User created" message is a confirmation, not an error. Announce it as a
status message, not an alert.

### Screen 2: user details (`/user`)

- Heading "Your details", with a "Sign out" button.
- Shows Username, First name, Last name, and Phone number as label and value rows.
- Shows a loading state while the request runs.
- If the request fails for a reason other than 401, shows "Couldn't load your
  details." and a "Try again" button.
- The `test` session shows this sample data and makes no backend call:
  `test`, `Test`, `User`, `(555) 555-0100`.

### Screen 3: create user (`/create-user`)

- Heading "Create user", reachable without signing in.
- Fields, all required: Username, First name, Last name, Phone number, and
  Password. These match the rows on Screen 2, plus a password so the new user
  can sign in.
- A primary "Create user" button and a secondary "Back to sign in" button that
  returns to Screen 1 without sending anything.
- While waiting, the button reads "Creating user…" and repeat submissions are
  ignored.
- On success, go to Screen 1 with the "User created" message. Don't sign the new
  user in automatically.
- There is no `test` shortcut for this screen. Without a backend, it shows the
  server message.

| Situation | Message |
|---|---|
| Empty field | Enter a username / first name / last name / phone number / password |
| `/createUser` returns 409 | That username is already taken |
| `/createUser` returns 400 | Check the details and try again |
| Server unreachable, or any other error | Couldn't reach the server. Try again. |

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
  app.routes.ts                  /login, /user, /create-user, redirects
  core/
    auth.service.ts              Sign in, sign out, session state
    auth.guard.ts                Sends signed-out users to /login
    auth.interceptor.ts          Adds the token, handles rejected tokens
    user.service.ts              Gets the user data, creates users
    user-data.model.ts           UserData type
  login/                         Screen 1
  user/                          Screen 2
  create-user/                   Screen 3
Dockerfile                       Added later; see "Deployment"
```

## Steps

### 1. Create the project

- [x] With this file in an otherwise empty folder, run this from that folder:

  ```bash
  ng new my-app --directory . --style=css --routing --ssr=false --defaults
  ```

- [x] Add the environment files:

  ```bash
  ng generate environments
  ```

- [x] Put `apiBaseUrl: '/api'` and a `testLogin` setting in both environment
  files. `testLogin` is `null` in production. In development it holds the test
  username, password, and sample user data.
- [x] Create `proxy.conf.json` so `/api/login` reaches
  `http://localhost:8080/login`, with the `/api` prefix removed. Reference it as
  `proxyConfig` in the `serve` options in `angular.json`.

The `/api` prefix matters: `/login` is both a page in this app and a backend
endpoint, so forwarding `/login` directly would break the page.

**Check:** `ng build` succeeds and `ng serve` shows the starter page.

### 2. Build the sign-in logic

- [x] `AuthService`: handles the test login, calls `/login`, and holds the
  session in a private signal. It records whether the session is real or a test.
- [x] Route guard: lets signed-in users reach `/user` and redirects everyone
  else to `/login`.
- [x] Interceptor: adds the `Authorization` header only to `apiBaseUrl` requests
  other than `/login`.
- [x] Interceptor: on a 401 from those same requests, clears the session and goes
  to `/login` with the session expired message. A 401 from `/login` itself means
  wrong details, not an expired session.
- [x] Routes: `/login`, guarded `/user`, and a redirect to `/login` for anything
  else.

**Check:** unit tests for the service, guard, and interceptor pass.

### 3. Build Screen 1

- [x] Build the form, validation, waiting state, and messages described above.
- [x] Go to `/user` after a successful sign-in.

**Check:** `test` / `test` reaches `/user` with no request to `/api/login`.

### 4. Build Screen 2

- [x] `UserService`: returns sample data for a test session, otherwise calls
  `/getUserData`.
- [x] Build the details, loading, error, and sign out behavior described above.
- [x] Remove the starter page content, leaving only the router outlet.

**Check:** `test` / `test` shows the sample data, and signing out returns to
`/login` and blocks `/user`.

### 5. Complete the automated tests

Use Angular's HTTP testing tools to simulate the backend.

- [x] `test` / `test` makes no backend calls.
- [x] With `testLogin` set to `null`, `test` / `test` is sent to `/login` like
  any other sign-in.
- [x] A valid login opens Screen 2, and the data request carries the token.
- [x] A 401 from `/login` stays on Screen 1 with the correct message.
- [x] A server error on Screen 1 shows the server message.
- [x] Empty fields show validation messages and send nothing.
- [x] A 401 from `/getUserData` returns to Screen 1 with the expired message.
- [x] Another `/getUserData` error shows "Try again", which repeats the request.
- [x] Opening `/user` while signed out redirects to `/login`.

**Check:** `ng test --watch=false` passes.

### 6. Verify the finished app

- [x] `ng test --watch=false` passes and `ng build` succeeds.
- [x] Click through both screens in a browser at desktop and phone widths, with
  no console errors.
- [x] Search the production output in `dist/` for `555-0100`. There should be no
  matches, which shows the test data was left out.

### 7. Build Screen 3: create user

- [ ] `UserService`: add `createUser()`, which posts to `/createUser`.
- [ ] Interceptor: treat `/createUser` like `/login`. Send no token, and a 401
  from it must not end a session.
- [ ] Routes: add an unguarded `/create-user`.
- [ ] Screen 1: add the "Add user" button, and show the "User created" message
  when returning from Screen 3.
- [ ] Build the form, validation, waiting state, and messages described in
  "Screen 3".

**Check:** in development, "Add user" opens `/create-user`, and "Back to sign
in" returns to `/login` with no request sent.

### 8. Test Screen 3

Use Angular's HTTP testing tools to simulate the backend.

- [ ] "Add user" on Screen 1 opens Screen 3.
- [ ] Empty fields show validation messages and send nothing.
- [ ] A valid form posts all five fields to `/createUser` with no
  `Authorization` header.
- [ ] A 201 returns to Screen 1 with the "User created" message, without signing
  in.
- [ ] A 409 stays on Screen 3 with the username taken message.
- [ ] A 400 stays on Screen 3 with the check details message.
- [ ] A server error stays on Screen 3 with the server message.
- [ ] Repeat submissions while waiting send only one request.
- [ ] "Back to sign in" returns to Screen 1 and sends nothing.

**Check:** `ng test --watch=false` passes.

### 9. Verify again

- [ ] `ng test --watch=false` passes and `ng build` succeeds.
- [ ] Click through all three screens in a browser at desktop and phone widths,
  with no console errors.
- [ ] Search the production output in `dist/` for `555-0100` again. There should
  be no matches.

## Done when

- Every box in "Steps" is ticked.
- `test` / `test` works from start to finish in development.
- "Add user" leads to Screen 3, and Screen 3 returns to Screen 1.

## Deployment

The app will be built into a Docker image and deployed to AWS. The deploy tools
aren't chosen yet, so this section records only what is decided and what the
setup must do.

**Decided:**

- Package the production build (`ng build`) as a Docker image.
- Deploy that image to AWS. It doesn't need Kubernetes.

**To decide:**

- The deploy tools, such as the CI/CD system that builds and deploys the image.
- Where the image is stored, such as Amazon ECR.
- Which AWS service runs the container, and how traffic reaches it, such as a
  load balancer.
- How the backend is deployed alongside the front end.

**Whatever is chosen must:**

- Serve the files from `dist/my-app/browser` from a small web server in the
  image.
- Serve `index.html` for app pages such as `/user` and `/create-user`, so a
  refresh or direct link works.
- Forward `/api` to the backend with the `/api` prefix removed, the same way
  `proxy.conf.json` does in development.
- Use HTTPS.
- Use the production build only, so the test login and sample data stay out of
  the image.

## Afterward, with the real backend

- [ ] Compare the real responses with "API contract" and fix any differences.
- [ ] Test a valid login, a wrong password, and an expired token.
- [ ] Test creating a user, a taken username, and signing in as the new user.
- [ ] Once the deploy tools are chosen, add steps to this plan for the
  Dockerfile, the AWS setup, and the pipeline. They must meet the requirements
  in "Deployment".
