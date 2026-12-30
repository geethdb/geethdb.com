import { DOCUMENT, ViewportScroller } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ADDRESS } from './about.ts';
import { Finder, SearchButton } from './parts/finder.ts';
import { GITHUB } from './release.ts';

@Component({
  selector: 'gd-root',
  imports: [Finder, RouterLink, RouterLinkActive, RouterOutlet, SearchButton],
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // <geeth-theme> comes from Geeth Theme
  template: `
    <button class="skip" type="button" (click)="skip()">Skip to the text</button>
    <header class="top">
      <a class="name" routerLink="/">
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
          <path d="M26.6 8.4C25.4 5.4 21.2 3.6 16 3.6 9.4 3.6 4.4 6.4 4.4 9.8V22.2C4.4 25.6 9.4 28.4 16 28.4S27.6 25.6 27.6 22.2V17.6" fill="none" stroke="currentColor" stroke-width="4" />
          <path class="north" d="M30.6 13.7V20.3L10.6 17z" />
        </svg>
        geethdb
      </a>
      <gd-search-button />
      <nav aria-label="Pages">
        <a routerLink="/docs" routerLinkActive="here" ariaCurrentWhenActive="page">Docs</a>
        <a routerLink="/blog" routerLinkActive="here" ariaCurrentWhenActive="page">Blog</a>
        <a routerLink="/downloads" routerLinkActive="here" ariaCurrentWhenActive="page">Downloads</a>
        <a routerLink="/company" routerLinkActive="here" ariaCurrentWhenActive="page">Company</a>
      </nav>
      <geeth-theme theme="kickblock" font-folder="typefaces/"></geeth-theme>
    </header>
    <main id="text" tabindex="-1"><router-outlet /></main>
    <footer class="bottom">
      <p class="big">geethdb</p>
      <nav aria-label="geethdb">
        <a routerLink="/docs/getting-started">Getting started</a>
        <a routerLink="/docs">Docs</a>
        <a routerLink="/downloads">Downloads</a>
        <a routerLink="/docs/benchmarks">Benchmarks</a>
        <a routerLink="/docs/security">Security</a>
      </nav>
      <nav aria-label="More">
        <a routerLink="/blog">Blog</a>
        <a routerLink="/company">Company</a>
        <a [href]="github">GitHub</a>
        <a [href]="github + '/issues'">Report a problem</a>
        <a href="licences.txt">Licences</a>
      </nav>
      <nav aria-label="Also from Geeth">
        <a href="https://geeth-design.github.io/geeth.design/">Geeth Design</a>
        <a href="https://geeth.world/">geeth.world</a>
      </nav>
      <p class="whose">© 2026 Geeth LLC, {{ address.street }}, {{ address.city }}, {{ address.state }} {{ address.zip }}. All rights reserved. MongoDB, Hadoop, Spark, SQLite and other names are trademarks of their owners, who have nothing to do with geethdb.</p>
    </footer>
    <gd-finder />
  `,
})
export class App {
  protected readonly github = GITHUB;
  protected readonly address = ADDRESS;
  private readonly page = inject(DOCUMENT);

  constructor() {
    // Headings that a link leads to stay below the bar at the top.
    inject(ViewportScroller).setOffset(() => [0, (this.page.querySelector<HTMLElement>('.top')?.offsetHeight ?? 68) + 20]);
  }

  protected skip(): void {
    this.page.getElementById('text')?.focus();
  }
}
