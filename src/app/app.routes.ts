import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/home').then((m) => m.Home) },
  {
    path: 'thoughts',
    loadComponent: () => import('./features/thoughts/thoughts').then((m) => m.ThoughtsPage),
  },
  {
    path: 'thoughts/:entryId/:thoughtId',
    loadComponent: () => import('./features/trail/trail').then((m) => m.TrailPage),
  },
  {
    path: 'thoughts/:entryId/:thoughtId/arrow',
    data: { fullscreen: true },
    loadComponent: () => import('./features/arrow/wizard').then((m) => m.ArrowWizard),
  },
  {
    path: 'arrow/:id/continue',
    data: { fullscreen: true },
    loadComponent: () => import('./features/arrow/wizard').then((m) => m.ArrowWizard),
  },
  {
    path: 'log/new/:arrowId',
    data: { fullscreen: true },
    loadComponent: () => import('./features/log/start').then((m) => m.LogStart),
  },
  {
    path: 'log/:id/write',
    data: { fullscreen: true },
    loadComponent: () => import('./features/log/write').then((m) => m.LogWrite),
  },
  {
    path: 'log/:id/rate',
    data: { fullscreen: true },
    loadComponent: () => import('./features/log/rate').then((m) => m.LogRate),
  },
  {
    path: 'log/:id',
    loadComponent: () => import('./features/log/log').then((m) => m.LogPage),
  },
  {
    path: 'arrow/:id',
    loadComponent: () => import('./features/arrow/detail').then((m) => m.ArrowDetail),
  },
  // Records and challenges now live together under Gedachten.
  { path: '5g', pathMatch: 'full', redirectTo: 'thoughts' },
  { path: 'challenge', pathMatch: 'full', redirectTo: 'thoughts' },
  {
    path: '5g/new',
    data: { fullscreen: true },
    loadComponent: () => import('./features/fiveg/wizard').then((m) => m.Wizard),
  },
  // The quick note became part of the 5G wizard ("Rest later afmaken"); keep old links working.
  { path: '5g/quick', redirectTo: '5g/new' },
  { path: '5g/:id', loadComponent: () => import('./features/fiveg/detail').then((m) => m.Detail) },
  { path: '5g/:id/edit', loadComponent: () => import('./features/fiveg/edit').then((m) => m.Edit) },
  {
    path: '5g/:id/complete',
    data: { fullscreen: true },
    loadComponent: () => import('./features/fiveg/wizard').then((m) => m.Wizard),
  },
  {
    path: 'challenge/new/:entryId/:thoughtId',
    data: { fullscreen: true },
    loadComponent: () => import('./features/challenge/wizard').then((m) => m.ChallengeWizard),
  },
  {
    path: 'challenge/experiment/new',
    data: { fullscreen: true, phase: 'plan' },
    loadComponent: () => import('./features/experiment/wizard').then((m) => m.ExperimentWizard),
  },
  {
    path: 'challenge/experiment/new/:entryId/:thoughtId',
    data: { fullscreen: true, phase: 'plan' },
    loadComponent: () => import('./features/experiment/wizard').then((m) => m.ExperimentWizard),
  },
  {
    path: 'challenge/experiment/from/:challengeId',
    data: { fullscreen: true, phase: 'plan' },
    loadComponent: () => import('./features/experiment/wizard').then((m) => m.ExperimentWizard),
  },
  {
    path: 'challenge/experiment/:id/plan',
    data: { fullscreen: true, phase: 'plan' },
    loadComponent: () => import('./features/experiment/wizard').then((m) => m.ExperimentWizard),
  },
  {
    path: 'challenge/experiment/:id/outcome',
    data: { fullscreen: true, phase: 'outcome' },
    loadComponent: () => import('./features/experiment/wizard').then((m) => m.ExperimentWizard),
  },
  {
    path: 'challenge/experiment/:id',
    loadComponent: () => import('./features/experiment/detail').then((m) => m.ExperimentDetail),
  },
  {
    path: 'challenge/:id',
    loadComponent: () => import('./features/challenge/detail').then((m) => m.ChallengeDetail),
  },
  {
    path: 'challenge/:id/trail',
    loadComponent: () => import('./features/trail/trail').then((m) => m.TrailPage),
  },
  {
    path: 'challenge/:id/continue',
    data: { fullscreen: true },
    loadComponent: () => import('./features/challenge/wizard').then((m) => m.ChallengeWizard),
  },
  {
    path: 'circle',
    loadComponent: () => import('./features/circle/list').then((m) => m.CircleList),
  },
  {
    path: 'circle/new',
    data: { fullscreen: true },
    loadComponent: () => import('./features/circle/editor').then((m) => m.CircleEditor),
  },
  {
    path: 'circle/new/:entryId',
    data: { fullscreen: true },
    loadComponent: () => import('./features/circle/editor').then((m) => m.CircleEditor),
  },
  {
    path: 'circle/:id',
    loadComponent: () => import('./features/circle/view').then((m) => m.CircleView),
  },
  {
    path: 'circle/:id/edit',
    data: { fullscreen: true },
    loadComponent: () => import('./features/circle/editor').then((m) => m.CircleEditor),
  },
  { path: 'day/:date', loadComponent: () => import('./features/day/day').then((m) => m.DayPage) },
  { path: 'mood', loadComponent: () => import('./features/mood/diary').then((m) => m.MoodDiary) },
  {
    path: 'mood/:date',
    loadComponent: () => import('./features/mood/diary').then((m) => m.MoodDiary),
  },
  {
    path: 'session',
    data: { fullscreen: true },
    loadComponent: () => import('./features/session/overview').then((m) => m.SessionOverview),
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings').then((m) => m.SettingsPage),
  },
  { path: 'help', loadComponent: () => import('./features/help').then((m) => m.HelpPage) },
  { path: '**', redirectTo: '' },
];
