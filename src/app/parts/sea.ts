import { Component } from '@angular/core';

/** How light the sea is at each depth, from 0 to 1, and the color that is there now. styles.css knows the colors. */
const SEA = [[0.13, '--abyss'], [0.21, '--sea-1'], [0.3, '--sea-3'], [0.44, '--sea-5'], [0.64, '--sea-6'], [0.76, '--sea-7'], [0.9, '--foam']] as const;
const LAND = [[0.13, '--abyss'], [0.6, '--hill'], [0.77, '--high'], [0.9, '--shore']] as const;

/** Lays each color over the one before, from where that one is reached. */
const steps = (all: readonly (readonly [number, string])[]) =>
  all.slice(1).map(([light, color], n) => {
    const rise = 1 / (light - all[n]![0]);
    return { rise, start: -all[n]![0] * rise, color: `var(${color})`, name: `${color}${n}` };
  });

/** Draws the pictures of the sea in other colors: "filter: url(#sea)". It knows land by its yellow. */
@Component({
  selector: 'gd-sea',
  template: `
    <svg width="0" height="0" aria-hidden="true">
      <filter id="sea" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceGraphic" result="light" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.2126 0.7152 0.0722 0 0" />
        @for (part of parts; track part.name) {
          <feFlood [style.flood-color]="'var(--abyss)'" [attr.result]="part.name" />
          @for (step of part.steps; track step.name) {
            <feComponentTransfer in="light" [attr.result]="part.name + step.name + 'a'"><feFuncA type="linear" [attr.slope]="step.rise" [attr.intercept]="step.start" /></feComponentTransfer>
            <feFlood [style.flood-color]="step.color" [attr.result]="part.name + step.name + 'b'" />
            <feComposite operator="in" [attr.in]="part.name + step.name + 'b'" [attr.in2]="part.name + step.name + 'a'" [attr.result]="part.name + step.name" />
          }
          <feMerge [attr.result]="part.name">
            <feMergeNode [attr.in]="part.name" />
            @for (step of part.steps; track step.name) { <feMergeNode [attr.in]="part.name + step.name" /> }
          </feMerge>
        }
        <feColorMatrix in="SourceGraphic" result="ground" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  8 0 -8 0 -0.6" />
        <feComposite operator="in" in="land" in2="ground" result="shown" />
        <feMerge><feMergeNode in="sea" /><feMergeNode in="shown" /></feMerge>
      </filter>
    </svg>
  `,
  styles: ':host { position: absolute; }',
})
export class Sea {
  protected readonly parts = [{ name: 'sea', steps: steps(SEA) }, { name: 'land', steps: steps(LAND) }];
}
