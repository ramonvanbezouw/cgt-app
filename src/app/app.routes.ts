import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/home').then((m) => m.Home) },
  { path: '5g', loadComponent: () => import('./features/fiveg/list').then((m) => m.FiveGList) },
  {
    path: '5g/new',
    data: { mode: 'full', fullscreen: true },
    loadComponent: () => import('./features/fiveg/wizard').then((m) => m.Wizard),
  },
  {
    path: '5g/quick',
    data: { mode: 'quick', fullscreen: true },
    loadComponent: () => import('./features/fiveg/wizard').then((m) => m.Wizard),
  },
  { path: '5g/:id', loadComponent: () => import('./features/fiveg/detail').then((m) => m.Detail) },
  { path: '5g/:id/edit', loadComponent: () => import('./features/fiveg/edit').then((m) => m.Edit) },
  {
    path: '5g/:id/complete',
    data: { mode: 'full', fullscreen: true },
    loadComponent: () => import('./features/fiveg/wizard').then((m) => m.Wizard),
  },
  {
    path: 'challenge',
    data: { tool: 'challenge' },
    loadComponent: () => import('./features/soon').then((m) => m.Soon),
  },
  {
    path: 'circle',
    data: { tool: 'circle' },
    loadComponent: () => import('./features/soon').then((m) => m.Soon),
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings').then((m) => m.SettingsPage),
  },
  { path: 'help', loadComponent: () => import('./features/help').then((m) => m.HelpPage) },
  { path: '**', redirectTo: '' },
];
