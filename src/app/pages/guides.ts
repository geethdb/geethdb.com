import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { about } from '../about.ts';
import { GROUPS } from '../guides/made/index.ts';

@Component({
  selector: 'gd-guides',
  imports: [RouterLink],
  template: `
    <section class="plain guides">
      <h1>Guides</h1>
      <p class="lead">New here? <a routerLink="/docs/getting-started">Getting started</a> leads from the download to the
        first questions.</p>
      @for (group of groups; track group.title) {
        <h2>{{ group.title }}</h2>
        <ul>
          @for (guide of group.guides; track guide.name) {
            <li>
              <a [routerLink]="['/docs', guide.name]">{{ guide.title }}</a>
              <span>{{ guide.about }}</span>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class Guides {
  protected readonly groups = GROUPS;

  constructor() {
    about('Guides · geethdb', 'How to use geethdb: queries, jobs, search, the server, backups, replicas and clusters.');
  }
}
