import { Environment } from '../../environments/environment.model';

export const SAMPLE_USER = {
  username: 'test',
  firstName: 'Test',
  lastName: 'User',
  phoneNumber: '(555) 555-0100',
};

/** Test environment with the test login enabled, independent of the build's environment file. */
export const DEV_ENV: Environment = {
  apiBaseUrl: '/api',
  testLogin: { username: 'test', password: 'test', userData: SAMPLE_USER },
};

export const PROD_ENV: Environment = { apiBaseUrl: '/api', testLogin: null };
