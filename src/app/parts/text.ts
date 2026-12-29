import { DOCUMENT } from '@angular/common';
import { computed, Directive, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router } from '@angular/router';

/** A text that tools/markdown.ts has made of our own Markdown, and made safe. */
@Directive({ selector: '[gdText]', host: { '[innerHTML]': 'html()', '(click)': 'clicked($event)' } })
export class Text {
  readonly gdText = input.required<string>();
  private readonly router = inject(Router);
  private readonly page = inject(DOCUMENT);
  private readonly safe = inject(DomSanitizer);
  protected readonly html = computed(() => this.safe.bypassSecurityTrustHtml(this.gdText()));

  /** Links in the text go to other pages without loading the whole website again, and buttons copy the code beside them. */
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
