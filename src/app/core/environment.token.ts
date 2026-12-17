import { InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';
import { Environment } from '../../environments/environment.model';

/** The build's environment, injectable so tests can swap it (for example, testLogin: null). */
export const ENVIRONMENT = new InjectionToken<Environment>('ENVIRONMENT', {
  providedIn: 'root',
  factory: () => environment,
});
