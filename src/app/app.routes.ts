import {Routes} from '@angular/router';
import {adminAuthGuard} from './guards/admin-auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/portal/portal').then((m) => m.Portal),
    title: "Aarav — Men's Fertility & IVF Companion",
  },
  {
    path: 'portal',
    loadComponent: () => import('./pages/portal/portal').then((m) => m.Portal),
    title: "Aarav — Men's Fertility & IVF Companion",
  },
  {
    path: 'checklist',
    loadComponent: () =>
      import('./pages/checklist/checklist').then((m) => m.Checklist),
    title: 'Clinic Checklist — Aarav',
  },
  {
    path: 'costs',
    loadComponent: () => import('./pages/costs/costs').then((m) => m.Costs),
    title: 'INR Cost Estimator — Aarav',
  },
  {
    path: 'admin/login',
    loadComponent: () =>
      import('./pages/admin-login/admin-login').then((m) => m.AdminLogin),
    title: 'Admin Login — Aarav',
  },
  {
    path: 'admin',
    redirectTo: 'cms',
    pathMatch: 'full',
  },
  {
    path: 'cms',
    canActivate: [adminAuthGuard],
    loadComponent: () => import('./pages/cms/cms').then((m) => m.Cms),
    title: 'Content Management Panel (CMS) — Aarav',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
