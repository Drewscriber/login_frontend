import { Environment } from './environment.model';

// Development build only. Replaces environment.ts via fileReplacements in angular.json.
export const environment: Environment = {
  apiBaseUrl: '/api',
  testLogin: {
    username: 'test',
    password: 'test',
    userData: {
      username: 'test',
      firstName: 'Test',
      lastName: 'User',
      phoneNumber: '(555) 555-0100',
    },
  },
};
