import { LocationStrategy, TrailingSlashPathLocationStrategy } from '@angular/common';
import type { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import type { ResolveFn, Routes } from '@angular/router';

import { GUIDES } from './guides/made/index.ts';
import type { Made } from './pages/guide.ts';
import { TEXTS } from './posts/made/index.ts';

const guide: ResolveFn<Made> = async (route) => (await GUIDES[route.params['guide']]!()).default;
const html: ResolveFn<string> = async (route) => (await TEXTS[route.params['post']]!()).default;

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
  { path: 'blog', pathMatch: 'full', loadComponent: async () => (await import('./pages/blog.ts')).Blog },
  {
    path: 'blog/:post',
    canMatch: [(_: unknown, parts: { path: string }[]) => parts[1]!.path in TEXTS],
    loadComponent: async () => (await import('./pages/post.ts')).PostPage,
    resolve: { html },
  },
  { path: 'company', loadComponent: async () => (await import('./pages/company.ts')).Company },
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
    // GitHub Pages sends an address without the slash on to the one with it, so links lead there right away.
    { provide: LocationStrategy, useClass: TrailingSlashPathLocationStrategy },
  ],
};
