import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { CurrentUser, Tokens } from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = environment.apiUrl;

  readonly user = signal<CurrentUser | null>(null);
  readonly isLoggedIn = computed(() => this.user() !== null);

  get accessToken(): string | null {
    return localStorage.getItem('accessToken');
  }
  get refreshToken(): string | null {
    return localStorage.getItem('refreshToken');
  }

  login(email: string, password: string) {
    return this.http
      .post<Tokens>(`${this.api}/auth/login`, { email, password })
      .pipe(
        tap((tokens) => this.saveTokens(tokens)),
        switchMap(() => this.loadMe()),
      );
  }

  loadMe() {
    return this.http
      .get<CurrentUser>(`${this.api}/auth/me`)
      .pipe(tap((user) => this.user.set(user)));
  }

  refresh() {
    return this.http
      .post<Tokens>(`${this.api}/auth/refresh`, {
        refreshToken: this.refreshToken,
      })
      .pipe(tap((tokens) => this.saveTokens(tokens)));
  }

  logout() {
    this.http
      .post(`${this.api}/auth/logout`, {})
      .pipe(catchError(() => of(null)))
      .subscribe(() => this.clearSession());
  }

  /** Local cleanup only (used when the refresh token is no longer valid) */
  clearSession() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    this.user.set(null);
    this.router.navigate(['/login']);
  }

  /** Works with "employees:read" strings or { module, action } objects */
  hasPermission(module: string, action: string): boolean {
    const list = this.user()?.permissions ?? [];
    return list.some((p) =>
      typeof p === 'string'
        ? p === `${module}:${action}`
        : (p as { module: string; action: string }).module === module &&
          (p as { module: string; action: string }).action === action,
    );
  }

  private saveTokens(tokens: Tokens) {
    localStorage.setItem('accessToken', tokens.accessToken);
    localStorage.setItem('refreshToken', tokens.refreshToken);
  }
}