import {Routes} from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/cms/cms').then((m) => m.Cms),
    title: 'Content Management Panel (CMS) — Aarav',
  },
  {
    path: 'cms',
    loadComponent: () => import('./pages/cms/cms').then((m) => m.Cms),
    title: 'Content Management Panel (CMS) — Aarav',
  },
  {
    path: 'portal',
    loadComponent: () => import('./pages/portal/portal').then((m) => m.Portal),
    title: 'Patient Portal — Aarav',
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
    path: '**',
    redirectTo: '',
  },
];
