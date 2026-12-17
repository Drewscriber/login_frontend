import { UserData } from '../app/core/user-data.model';

export interface TestLogin {
  username: string;
  password: string;
  userData: UserData;
}

export interface Environment {
  /** Base URL for backend calls. Proxied to the backend in development. */
  apiBaseUrl: string;
  /** Development-only shortcut that skips /login. Must be null in production. */
  testLogin: TestLogin | null;
}
