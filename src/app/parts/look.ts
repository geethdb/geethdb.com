import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, DestroyRef, ElementRef, inject } from '@angular/core';
import { createThemePicker, currentTheme, paletteTokens, restoreTheme } from '@geeth.io/theme';

/** The colors of the sea chart, in which the website was drawn. The script in index.html knows them, too. */
const CHART = 'sea-chart';

/** The switch for light and dark, and the panel with palettes, themes, icons and fonts. */
@Component({ selector: 'gd-look', template: '' })
export class Look {
  constructor() {
    const place = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const page = inject(DOCUMENT);
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const root = page.documentElement;
      const isEdited = (mode: 'light' | 'dark') =>
        JSON.stringify(paletteTokens(CHART, mode)) !== JSON.stringify(paletteTokens(CHART, mode, { edited: false }));
      const follow = () => {
        // With its own colors, the chart is shown as it was drawn. See styles.css.
        root.toggleAttribute('data-chart', currentTheme().palette === CHART && !isEdited('light') && !isEdited('dark'));
        const bar = page.querySelector('.top');
        if (bar) page.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(bar).backgroundColor);
      };
      root.addEventListener('geeth-theme-change', follow);
      // The website can be in a folder, and its pages are in folders of their own.
      restoreTheme({ palette: CHART }, { fontFolder: new URL('typefaces/', page.baseURI).pathname });
      const remove = createThemePicker(place);
      destroyed.onDestroy(() => {
        root.removeEventListener('geeth-theme-change', follow);
        remove();
      });
    });
  }
}
