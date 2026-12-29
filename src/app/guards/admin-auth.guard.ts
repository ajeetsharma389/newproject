import {isPlatformBrowser} from '@angular/common';
import {PLATFORM_ID, inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {AdminAuth} from '../services/admin-auth';

export const adminAuthGuard: CanActivateFn = async () => {
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  const auth = inject(AdminAuth);
  const router = inject(Router);

  if (!isBrowser) {
    return router.createUrlTree(['/admin/login']);
  }

  if (auth.isAuthenticated()) {
    const valid = await auth.verifySession();
    if (valid) return true;
  }

  return router.createUrlTree(['/admin/login']);
};
