import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { about } from '../about.ts';

@Component({
  selector: 'gd-missing',
  imports: [RouterLink],
  template: `
    <section class="plain">
      <h1>This page is not on the chart</h1>
      <p>The address may have changed. The <a routerLink="/docs">guides</a> and the
        <a routerLink="/downloads">downloads</a> are still where they were.</p>
    </section>
  `,
})
export class Missing {
  constructor() {
    about('Not found · geethdb', 'There is no page with this address.');
  }
}
