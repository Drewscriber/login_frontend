import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ENVIRONMENT } from './environment.token';

/**
 * For backend requests other than /login: adds the bearer token, and on a 401
 * clears the session and returns to /login with the "session expired" message.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const env = inject(ENVIRONMENT);
  const auth = inject(AuthService);
  const router = inject(Router);

  const isApi = req.url.startsWith(`${env.apiBaseUrl}/`);
  const isLogin = req.url === auth.loginUrl;
  if (!isApi || isLogin) {
    return next(req);
  }

  const token = auth.token();
  const authed = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authed).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        auth.expireSession();
        void router.navigate(['/login']);
      }
      return throwError(() => err);
    }),
  );
};
