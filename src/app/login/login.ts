import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/auth.service';

export const LOGIN_MESSAGES = {
  usernameRequired: 'Enter your username',
  passwordRequired: 'Enter your password',
  wrongDetails: 'Username or password is incorrect',
  serverError: "Couldn't reach the server. Try again.",
  sessionExpired: 'Your session expired. Sign in again.',
} as const;

type Field = 'username' | 'password';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly messages = LOGIN_MESSAGES;
  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected readonly submitting = signal(false);
  private readonly submitted = signal(false);
  private readonly error = signal<string | null>(null);

  /** Form-level message: a sign-in error, or the expired-session notice. */
  protected readonly banner = computed(
    () => this.error() ?? (this.auth.sessionExpired() ? LOGIN_MESSAGES.sessionExpired : null),
  );

  private readonly usernameInput =
    viewChild.required<ElementRef<HTMLInputElement>>('usernameInput');
  private readonly passwordInput =
    viewChild.required<ElementRef<HTMLInputElement>>('passwordInput');

  protected showError(field: Field): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.submitted());
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Move focus to the first invalid field so screen readers announce its message.
      (this.form.controls.username.invalid
        ? this.usernameInput()
        : this.passwordInput()
      ).nativeElement.focus();
      return;
    }

    const { username, password } = this.form.getRawValue();
    this.error.set(null);
    this.submitting.set(true);
    this.auth
      .login(username, password)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/user']),
        error: (err: unknown) => {
          this.error.set(
            err instanceof HttpErrorResponse && err.status === 401
              ? LOGIN_MESSAGES.wrongDetails
              : LOGIN_MESSAGES.serverError,
          );
        },
      });
  }
}
