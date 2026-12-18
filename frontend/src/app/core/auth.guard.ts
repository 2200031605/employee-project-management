import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';

// Only logged-in users can open the page
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.accessToken) return router.createUrlTree(['/login']);
  if (auth.user()) return true;

  // Page refresh: token is in localStorage but user info is lost, so reload it
  return auth.loadMe().pipe(
    map(() => true),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};

// Only users with a permission can open the page (used from Step 5 onwards)
export const permissionGuard =
  (module: string, action: string): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return auth.hasPermission(module, action)
      ? true
      : router.createUrlTree(['/dashboard']);
  };