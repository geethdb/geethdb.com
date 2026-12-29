import { LocationStrategy, TrailingSlashPathLocationStrategy, ViewportScroller } from '@angular/common';
import { inject, provideEnvironmentInitializer } from '@angular/core';
import type { ApplicationConfig } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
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

/** The router goes to the top of every new page, also of the one that somebody has just opened and is reading. */
function keepFirstPlace(): void {
  const [scroller, router] = [inject(ViewportScroller), inject(Router)];
  const go = scroller.scrollToPosition.bind(scroller);
  scroller.scrollToPosition = (place, how) => {
    if (router.lastSuccessfulNavigation()?.id !== 1) go(place, how);
  };
}

export const CONFIG: ApplicationConfig = {
  providers: [
    provideRouter(
      ROUTES,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    // Somebody may already scroll and click while the page is still starting. Both stay as they are.
    provideClientHydration(withEventReplay()),
    provideEnvironmentInitializer(keepFirstPlace),
    // GitHub Pages sends an address without the slash on to the one with it, so links lead there right away.
    { provide: LocationStrategy, useClass: TrailingSlashPathLocationStrategy },
  ],
};
