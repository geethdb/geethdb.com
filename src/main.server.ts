import { mergeApplicationConfig } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import type { BootstrapContext } from '@angular/platform-browser';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';

import { App } from './app/app.ts';
import { CONFIG } from './app/config.ts';
import { GUIDES } from './app/guides/made/index.ts';
import { TEXTS } from './app/posts/made/index.ts';

// Every page is made once, when the website is built. No server runs behind it.
const server = provideServerRendering(
  withRoutes([
    {
      path: 'docs/:guide',
      renderMode: RenderMode.Prerender,
      getPrerenderParams: async () => Object.keys(GUIDES).map((guide) => ({ guide })),
    },
    {
      path: 'blog/:post',
      renderMode: RenderMode.Prerender,
      getPrerenderParams: async () => Object.keys(TEXTS).map((post) => ({ post })),
    },
    { path: '**', renderMode: RenderMode.Prerender },
  ]),
);
const config = mergeApplicationConfig(CONFIG, { providers: [server] });

export default (context: BootstrapContext) => bootstrapApplication(App, config, context);
