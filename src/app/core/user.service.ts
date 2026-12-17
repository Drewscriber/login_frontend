import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { AuthService } from './auth.service';
import { ENVIRONMENT } from './environment.token';
import { UserData } from './user-data.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly env = inject(ENVIRONMENT);

  /**
   * The signed-in user's details. A test session gets its sample data with no
   * backend call; a real session calls /getUserData (the interceptor adds the token).
   */
  getUserData(): Observable<UserData> {
    const sample = this.auth.testUserData();
    if (sample) {
      return of(sample);
    }
    return this.http.get<UserData>(`${this.env.apiBaseUrl}/getUserData`);
  }
}
