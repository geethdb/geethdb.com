import { DOCUMENT } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';

/** Lines for a terminal, with a button that copies them. */
@Component({
  selector: 'gd-command',
  template: `
    <pre tabindex="0"><code>{{ text() }}</code></pre>
    <button type="button" (click)="copy()">{{ said() }}</button>
  `,
})
export class Command {
  readonly text = input.required<string>();
  protected readonly said = signal('Copy');
  private readonly window = inject(DOCUMENT).defaultView;

  protected async copy(): Promise<void> {
    const isDone = await this.window?.navigator.clipboard.writeText(this.text()).then(() => true, () => false);
    this.said.set(isDone ? 'Copied' : 'Select the lines instead');
    setTimeout(() => this.said.set('Copy'), 2000);
  }
}
