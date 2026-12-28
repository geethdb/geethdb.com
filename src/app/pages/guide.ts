import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, input } from '@angular/core';
import { DomSanitizer, Meta, Title } from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { GROUPS } from '../guides/made/index.ts';
import { GITHUB } from '../release.ts';

export type Made = { title: string; html: string; headings: { id: string; text: string }[] };

const ALL = GROUPS.flatMap((group) => group.guides);

@Component({
  selector: 'gd-guide',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="reading">
      <nav class="shelf" aria-label="Guides">
        @for (group of groups; track group.title) {
          <h2>{{ group.title }}</h2>
          <ul>
            @for (one of group.guides; track one.name) {
              <li>
                <a [routerLink]="['/docs', one.name]" routerLinkActive="here" ariaCurrentWhenActive="page">{{ one.title }}</a>
              </li>
            }
          </ul>
        }
      </nav>
      <article>
        <p class="back"><a routerLink="/docs">All guides</a></p>
        <h1>{{ guide().title }}</h1>
        @if (guide().headings.length > 2) {
          <details class="inside">
            <summary>On this page</summary>
            <ul>
              @for (heading of guide().headings; track heading.id) {
                <li><a routerLink="." [fragment]="heading.id">{{ heading.text }}</a></li>
              }
            </ul>
          </details>
        }
        <div class="text" [innerHTML]="html()" (click)="follow($event)"></div>
        <footer>
          @if (next(); as next) {
            <a class="next" [routerLink]="['/docs', next.name]"><span>Next</span> {{ next.title }}</a>
          }
          <a [href]="source()">Suggest a change to this page</a>
        </footer>
      </article>
    </div>
  `,
})
export class GuidePage {
  readonly guide = input.required<Made>();
  protected readonly groups = GROUPS;
  private readonly router = inject(Router);
  private readonly page = inject(DOCUMENT);
  private readonly safe = inject(DomSanitizer);

  private readonly at = computed(() => ALL.findIndex((one) => one.title === this.guide().title));
  protected readonly next = computed(() => ALL[this.at() + 1]);
  protected readonly source = computed(() => `${GITHUB}/blob/main/${ALL[this.at()]?.name}.md`);
  // Our own guides, which tools/markdown.ts has made safe.
  protected readonly html = computed(() => this.safe.bypassSecurityTrustHtml(this.guide().html));

  constructor() {
    const [title, meta] = [inject(Title), inject(Meta)];
    effect(() => {
      const about = `${this.guide().title}: ${ALL[this.at()]?.about}. A guide to geethdb.`;
      title.setTitle(`${this.guide().title} · geethdb`);
      meta.updateTag({ name: 'description', content: about });
    });
  }

  /** Links in the text go to other guides without loading the whole website again. */
  protected follow(event: MouseEvent): void {
    const link = (event.target as Element).closest('a');
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!link.href.startsWith(this.page.baseURI)) return;
    event.preventDefault();
    void this.router.navigateByUrl(`/${link.href.slice(this.page.baseURI.length)}`);
  }
}
