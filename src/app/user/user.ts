import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { UserData } from '../core/user-data.model';
import { UserService } from '../core/user.service';

type ViewState = { status: 'loading' } | { status: 'loaded'; user: UserData } | { status: 'error' };

@Component({
  selector: 'app-user',
  templateUrl: './user.html',
  styleUrl: './user.css',
})
export class User implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly users = inject(UserService);
  private readonly router = inject(Router);

  protected readonly state = signal<ViewState>({ status: 'loading' });
  private request?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.request?.unsubscribe();
    this.state.set({ status: 'loading' });
    this.request = this.users.getUserData().subscribe({
      next: (user) => this.state.set({ status: 'loaded', user }),
      error: (err: unknown) => {
        // A 401 is handled by the interceptor, which returns to /login.
        if (!(err instanceof HttpErrorResponse && err.status === 401)) {
          this.state.set({ status: 'error' });
        }
      },
    });
  }

  protected signOut(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
