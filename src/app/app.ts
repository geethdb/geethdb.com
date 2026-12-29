import { DOCUMENT, ViewportScroller } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Finder, SearchButton } from './parts/finder.ts';
import { Sea } from './parts/sea.ts';
import { GITHUB } from './release.ts';

@Component({
  selector: 'gd-root',
  imports: [Finder, RouterLink, RouterLinkActive, RouterOutlet, Sea, SearchButton],
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // <geeth-theme> comes from Geeth Theme
  template: `
    <button class="skip" type="button" (click)="skip()">Skip to the text</button>
    <header class="top">
      <a class="name" routerLink="/">
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
          <circle class="ring" cx="16" cy="16" r="14.5" />
          <path class="north" d="M16 3.5 19.4 16H12.6z" />
          <path class="south" d="M16 28.5 12.6 16h6.8z" />
        </svg>
        geethdb
      </a>
      <gd-search-button />
      <nav aria-label="Pages">
        <a routerLink="/docs" routerLinkActive="here" ariaCurrentWhenActive="page">Docs</a>
        <a routerLink="/downloads" routerLinkActive="here" ariaCurrentWhenActive="page">Downloads</a>
        <a class="far" [href]="github">GitHub</a>
      </nav>
      <geeth-theme theme="fathomchart" font-folder="typefaces/"></geeth-theme>
    </header>
    <main id="text" tabindex="-1"><router-outlet /></main>
    <footer class="bottom">
      <p>geethdb, a database for SQL, documents, jobs and search.<br />© 2026 Geeth LLC. All rights reserved.</p>
      <nav aria-label="More">
        <a routerLink="/docs/getting-started">Getting started</a>
        <a routerLink="/docs">Docs</a>
        <a routerLink="/downloads">Downloads</a>
        <a routerLink="/docs/security">Security</a>
        <a href="licences.txt">Licences</a>
        <a [href]="github + '/issues'">Report a problem</a>
      </nav>
    </footer>
    <gd-finder />
    <gd-sea />
  `,
})
export class App {
  protected readonly github = GITHUB;
  private readonly page = inject(DOCUMENT);

  constructor() {
    // Headings that a link leads to stay below the bar at the top.
    inject(ViewportScroller).setOffset(() => [0, (this.page.querySelector<HTMLElement>('.top')?.offsetHeight ?? 68) + 20]);
  }

  protected skip(): void {
    this.page.getElementById('text')?.focus();
  }
}
