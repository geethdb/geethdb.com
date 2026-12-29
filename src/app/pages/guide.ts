import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { About, guideData } from '../about.ts';
import { FOUND } from '../guides/found.ts';
import { GROUPS } from '../guides/made/index.ts';
import { GITHUB } from '../release.ts';

export type Made = { title: string; html: string; headings: { id: string; text: string; level: number }[] };

const ALL = GROUPS.flatMap((group) => group.guides.map((guide) => ({ ...guide, group: group.title })));

@Component({
  selector: 'gd-guide',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="reading">
      <nav class="shelf" aria-label="Docs">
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
        <p class="path"><a routerLink="/docs">Docs</a> <span aria-hidden="true">/</span> {{ here()?.group }}</p>
        <h1>{{ guide().title }}</h1>
        @if (guide().headings.length > 2) {
          <details class="inside">
            <summary>On this page</summary>
            <ul>
              @for (heading of guide().headings; track heading.id) {
                <li [class.under]="heading.level > 2"><a routerLink="." [fragment]="heading.id">{{ heading.text }}</a></li>
              }
            </ul>
          </details>
        }
        <div class="text" [innerHTML]="html()" (click)="clicked($event)"></div>
        <footer>
          <nav aria-label="Before and after this page">
            @if (before(); as one) { <a class="before" [routerLink]="['/docs', one.name]"><span>Before</span> {{ one.title }}</a> }
            @if (next(); as one) { <a class="next" [routerLink]="['/docs', one.name]"><span>Next</span> {{ one.title }}</a> }
          </nav>
          <p><a [href]="source()">Suggest a change to this page</a></p>
        </footer>
      </article>
      <nav class="places" aria-label="On this page">
        @if (guide().headings.length > 2) {
          <h2>On this page</h2>
          <ul>
            @for (heading of guide().headings; track heading.id) {
              <li [class.under]="heading.level > 2">
                <a routerLink="." [fragment]="heading.id" [class.here]="heading.id === place()">{{ heading.text }}</a>
              </li>
            }
          </ul>
        }
      </nav>
    </div>
  `,
})
export class GuidePage {
  readonly guide = input.required<Made>();
  protected readonly groups = GROUPS;
  /** The heading above what is being read. */
  protected readonly place = signal('');
  private readonly router = inject(Router);
  private readonly page = inject(DOCUMENT);
  private readonly safe = inject(DomSanitizer);

  private readonly at = computed(() => ALL.findIndex((one) => one.title === this.guide().title));
  protected readonly here = computed(() => ALL[this.at()]);
  protected readonly before = computed(() => ALL[this.at() - 1]);
  protected readonly next = computed(() => ALL[this.at() + 1]);
  protected readonly source = computed(() => `${GITHUB}/blob/main/${this.here()?.name}.md`);
  // Our own guides, which tools/markdown.ts has made safe.
  protected readonly html = computed(() => this.safe.bypassSecurityTrustHtml(this.guide().html));

  constructor() {
    const [about, ends] = [inject(About), inject(DestroyRef)];
    effect(() => {
      const { name, title, about: says } = this.here()!;
      const [shown, text] = FOUND[name] ?? [title, `${title}: ${says}. From the docs of geethdb.`];
      about.set(`${shown} · geethdb`, text, `docs/${name}/`, (site) => guideData(site, name, title, text));
    });
    afterNextRender(() => {
      const window = this.page.defaultView!;
      let waits = 0;
      const look = () => {
        waits ||= window.requestAnimationFrame(() => {
          waits = 0;
          this.follow();
        });
      };
      window.addEventListener('scroll', look, { passive: true });
      ends.onDestroy(() => {
        window.removeEventListener('scroll', look);
        window.cancelAnimationFrame(waits);
      });
      this.follow();
    });
  }

  /** Marks the place in the list at the side, and keeps it in sight there. */
  private follow(): void {
    let place = '';
    for (const heading of this.page.querySelectorAll('.text :is(h2, h3)')) {
      if (heading.getBoundingClientRect().top > 140) break;
      place = heading.id;
    }
    if (place === this.place()) return;
    this.place.set(place);
    const list = this.page.querySelector('.places');
    const link = list?.querySelector<HTMLElement>(`a[href$="#${place}"]`);
    if (list && link) list.scrollTop = link.offsetTop - list.clientHeight / 2;
  }

  /** Links in the text go to other guides without loading the whole website again, and buttons copy the code beside them. */
  protected clicked(event: MouseEvent): void {
    const button = (event.target as Element).closest('button');
    if (button) return void this.copy(button);
    const link = (event.target as Element).closest('a');
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!link.href.startsWith(this.page.baseURI)) return;
    event.preventDefault();
    void this.router.navigateByUrl(`/${link.href.slice(this.page.baseURI.length).replace(/\/(?=#|$)/, '')}`);
  }

  private async copy(button: HTMLButtonElement): Promise<void> {
    const text = button.parentElement!.querySelector('code')!.textContent;
    const isDone = await this.page.defaultView!.navigator.clipboard.writeText(text).then(() => true, () => false);
    button.textContent = isDone ? 'Copied' : 'Select it instead';
    setTimeout(() => (button.textContent = 'Copy'), 2000);
  }
}
