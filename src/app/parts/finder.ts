import { DOCUMENT } from '@angular/common';
import { Component, computed, ElementRef, inject, Injectable, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { find } from '../find.ts';
import type { Part } from '../find.ts';

/** Opens the search from anywhere. */
@Injectable({ providedIn: 'root' })
export class Search {
  open: () => void = () => {};
}

/** Looks like a field, and opens the search. */
@Component({
  selector: 'gd-search-button',
  template: `
    <button type="button" class="search" (click)="search.open()">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="M12.7 12.7 18 18" /></svg>
      <span>Search the docs</span> <kbd aria-hidden="true">/</kbd>
    </button>
  `,
})
export class SearchButton {
  protected readonly search = inject(Search);
}

/** Searches all guides, here in the browser. The texts are only loaded when somebody searches. */
@Component({
  selector: 'gd-finder',
  imports: [RouterLink],
  host: { '(document:keydown)': 'key($event)' },
  template: `
    <dialog #box class="finder" aria-label="Search the docs" (click)="outside($event)" (keydown)="move($event)">
      <form method="dialog" (submit)="first($event)">
        <input #field type="search" placeholder="Search the docs" aria-label="Search the docs" autocomplete="off" spellcheck="false"
          (input)="wanted.set(field.value)" />
        <button type="button" (click)="box.close()">Close</button>
      </form>
      <div class="hits">
        @for (hit of hits(); track hit.guide + hit.id) {
          <a [routerLink]="['/docs', hit.guide]" [fragment]="hit.id || undefined" (click)="box.close()">
            <strong>{{ hit.heading || hit.title }}</strong>
            @if (hit.heading) { <span class="of">{{ hit.title }}</span> }
            <span class="around">@for (part of hit.around; track $index) {@if (part.isHit) {<mark>{{ part.text }}</mark>} @else {{{ part.text }}}}</span>
          </a>
        }
      </div>
      <p role="status">{{ says() }}</p>
    </dialog>
  `,
})
export class Finder {
  protected readonly wanted = signal('');
  private readonly parts = signal<Part[] | null>(null);
  private readonly isMissing = signal(false);
  protected readonly hits = computed(() => find(this.parts() ?? [], this.wanted()));
  protected readonly says = computed(() => {
    if (this.isMissing()) return 'The texts could not be loaded. Load the page again.';
    if (!this.wanted().trim()) return 'Try “backup”, “join” or “sign in”.';
    if (!this.parts()) return 'Loading the texts…';
    return this.hits().length ? '' : `Nothing in the docs has all of these words: ${this.wanted().trim()}`;
  });
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly page = inject(DOCUMENT);

  constructor() {
    inject(Search).open = () => this.open();
  }

  private open(): void {
    if (this.box().nativeElement.open) return;
    this.box().nativeElement.showModal();
    this.field().nativeElement.select();
    if (this.parts()) return;
    this.isMissing.set(false);
    import('../guides/made/all-parts.ts').then((made) => this.parts.set(made.default), () => this.isMissing.set(true));
  }

  protected key(event: KeyboardEvent): void {
    const isTyping = (event.target as Element).closest?.('input, textarea, select, [contenteditable]');
    const isSlash = event.key === '/' && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!isSlash && !(event.key === 'k' && (event.ctrlKey || event.metaKey))) return;
    event.preventDefault();
    this.open();
  }

  /** Enter goes to the best hit. */
  protected first(event: Event): void {
    event.preventDefault();
    this.links()[0]?.click();
  }

  protected outside(event: Event): void {
    if (event.target === this.box().nativeElement) this.box().nativeElement.close();
  }

  protected move(event: KeyboardEvent): void {
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const all = this.links();
    const next = all.indexOf(this.page.activeElement as HTMLAnchorElement) + by;
    if (next < 0) this.field().nativeElement.focus();
    else all[next]?.focus();
  }

  private links(): HTMLAnchorElement[] {
    return [...this.box().nativeElement.querySelectorAll<HTMLAnchorElement>('.hits a')];
  }
}
