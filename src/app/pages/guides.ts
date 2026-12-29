import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { About } from '../about.ts';
import { GROUPS } from '../guides/made/index.ts';
import { SearchButton } from '../parts/finder.ts';

@Component({
  selector: 'gd-guides',
  imports: [RouterLink, SearchButton],
  template: `
    <section class="strip">
      <img class="sea" src="pictures/strip.webp" width="2560" height="560" alt="" />
      <div>
        <h1>Docs</h1>
        <p class="lead">New here? <a routerLink="/docs/getting-started">Getting started</a> leads from the download to the
          first questions.</p>
        <gd-search-button />
      </div>
    </section>
    <section class="shelves">
      @for (group of groups; track group.title) {
        <div>
          <h2>{{ group.title }}</h2>
          <ul>
            @for (guide of group.guides; track guide.name) {
              <li>
                <a [routerLink]="['/docs', guide.name]">{{ guide.title }}</a>
                <span>{{ guide.about }}</span>
              </li>
            }
          </ul>
        </div>
      }
    </section>
  `,
})
export class Guides {
  protected readonly groups = GROUPS;

  constructor() {
    const text = 'All guides to geethdb: SQL and document queries, jobs, full-text and vector search, the server, users, backups, replicas and clusters.';
    inject(About).set('Docs: every guide to the database · geethdb', text, 'docs/');
  }
}
