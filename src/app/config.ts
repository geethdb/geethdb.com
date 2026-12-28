import type { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import type { ResolveFn, Routes } from '@angular/router';

import { GUIDES } from './guides/made/index.ts';
import type { Made } from './pages/guide.ts';

const guide: ResolveFn<Made> = async (route) => (await GUIDES[route.params['guide']]!()).default;

export const ROUTES: Routes = [
  { path: '', pathMatch: 'full', loadComponent: async () => (await import('./pages/home.ts')).Home },
  { path: 'downloads', loadComponent: async () => (await import('./pages/downloads.ts')).Downloads },
  { path: 'docs', pathMatch: 'full', loadComponent: async () => (await import('./pages/guides.ts')).Guides },
  {
    path: 'docs/:guide',
    canMatch: [(_: unknown, parts: { path: string }[]) => parts[1]!.path in GUIDES],
    loadComponent: async () => (await import('./pages/guide.ts')).GuidePage,
    resolve: { guide },
  },
  { path: '404', loadComponent: async () => (await import('./pages/missing.ts')).Missing },
  { path: '**', loadComponent: async () => (await import('./pages/missing.ts')).Missing },
];

export const CONFIG: ApplicationConfig = {
  providers: [
    provideRouter(
      ROUTES,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideClientHydration(),
  ],
};
