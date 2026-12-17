import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    title: 'Sign in',
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: 'user',
    title: 'Your details',
    canActivate: [authGuard],
    loadComponent: () => import('./user/user').then((m) => m.User),
  },
  { path: '**', redirectTo: 'login' },
];
