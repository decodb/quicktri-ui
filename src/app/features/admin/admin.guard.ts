import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Lets admins through.
 *  - not logged in  -> sign-in (with returnUrl)
 *  - logged in but not an admin -> home page
 * It checks both cases itself, so it is safe to use on its own, but listing
 * authGuard first on a route still reads clearer.
 */
export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/sign-in'], {
      queryParams: { returnUrl: state.url },
    });
  }

  if (auth.isAdmin()) {
    return true;
  }

  return router.createUrlTree(['/']); // change to your students' landing page, e.g. '/quizzes'
};