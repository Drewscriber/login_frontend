import { Environment } from './environment.model';

// Production build. No test login and no sample data.
export const environment: Environment = {
  apiBaseUrl: '/api',
  testLogin: null,
};
