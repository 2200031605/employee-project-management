import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  map,
  shareReplay,
  switchMap,
  throwError,
} from 'rxjs';
import { AuthService } from './auth.service';

// One refresh at a time: refresh tokens rotate, so parallel refreshes
// would look like token reuse and revoke the session.
let refreshing$: Observable<string> | null = null;

const addToken = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isAuthCall =
    req.url.includes('/auth/login') || req.url.includes('/auth/refresh');
  const token = auth.accessToken;
  const authReq = token && !isAuthCall ? addToken(req, token) : req;

  return next(authReq).pipe(
    catchError((error) => {
      const canRefresh =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isAuthCall &&
        !!auth.refreshToken;
      if (!canRefresh) return throwError(() => error);

      refreshing$ ??= auth.refresh().pipe(
        map((tokens) => tokens.accessToken),
        finalize(() => (refreshing$ = null)),
        shareReplay(1),
      );

      return refreshing$.pipe(
        switchMap((newToken) => next(addToken(req, newToken))),
        catchError((refreshError) => {
          auth.clearSession();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};