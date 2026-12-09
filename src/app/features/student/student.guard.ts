import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Lets students through.
 *  - not logged in -> sign-in (with returnUrl)
 *  - logged in but not a student (an admin) -> the admin area
 */
export const studentGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/sign-in'], {
      queryParams: { returnUrl: state.url },
    });
  }

  if (auth.user()?.role === 'STUDENT') {
    return true;
  }

  return router.createUrlTree(['/admin']);
};