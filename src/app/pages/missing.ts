import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { About } from '../about.ts';

@Component({
  selector: 'gd-missing',
  imports: [RouterLink],
  template: `
    <section class="plain">
      <h1>This page is not on the chart</h1>
      <p>The address may have changed. The <a routerLink="/docs">docs</a> and the
        <a routerLink="/downloads">downloads</a> are still where they were.</p>
    </section>
  `,
})
export class Missing {
  constructor() {
    inject(About).set('Not found · geethdb', 'There is no page with this address.', null);
  }
}
