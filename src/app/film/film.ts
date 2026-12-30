import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

import type { Scene, Stage } from './stage.ts';

/**
 * Shows the records in 3D behind the text, and lets them take another shape while somebody scrolls. The element has a
 * canvas and parts with data-film, which name the shapes and give the colors --tile-0 to --tile-3. Without WebGL or
 * scripts, everything but the film is there.
 */
@Directive({ selector: '[gdFilm]' })
export class Film {
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private stage: Stage | null = null;
  private parts: HTMLElement[] = [];
  private scenes: Scene[] = [];
  private at = -1;
  private readonly pointer = { x: 0, y: 0, turn: 0, tilt: 0 };
  private last = 0;
  private time = 0;
  private frame = 0;
  private isSeen = false;
  private isCalm = false;
  /** Which of the last frames took too long: without a graphics card, the film would hold up the whole page. */
  private late: boolean[] = [];

  constructor() {
    const ends = inject(DestroyRef);
    afterNextRender(() => {
      const stop = new AbortController();
      ends.onDestroy(() => {
        stop.abort();
        cancelAnimationFrame(this.frame);
        this.stage?.end();
        this.stage = null;
      });
      void this.start(stop.signal);
    });
  }

  private async start(signal: AbortSignal): Promise<void> {
    const { Stage } = await import('./stage.ts');
    if (signal.aborted) return;
    const canvas = this.root.querySelector('canvas')!;
    try {
      this.stage = new Stage(canvas);
    } catch {
      this.root.classList.add('still');
      return;
    }
    this.parts = [...this.root.querySelectorAll<HTMLElement>('[data-film]')];
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const again = () => {
      // Visitors can also turn motion off in the panel, under Size.
      const { effects } = document.documentElement.dataset;
      this.isCalm = calm.matches || effects === 'off' || this.root.classList.contains('slow');
      this.scenes = this.parts.map((part) => this.sceneOf(part));
      this.wake();
    };
    again();
    calm.addEventListener('change', again, { signal });
    dark.addEventListener('change', again, { signal });
    const looks = new MutationObserver(again);
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode', 'data-effects', 'style'] });
    const seen = new IntersectionObserver(([entry]) => {
      this.isSeen = entry!.isIntersecting;
      this.wake();
    });
    seen.observe(this.root);
    const size = new ResizeObserver(() => this.wake());
    size.observe(canvas);
    signal.addEventListener('abort', () => [looks, seen, size].forEach((one) => one.disconnect()));
    addEventListener('scroll', () => this.wake(), { signal, passive: true });
    document.addEventListener('visibilitychange', () => this.wake(), { signal });
    addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      this.pointer.x = event.clientX / innerWidth - 0.5;
      this.pointer.y = event.clientY / innerHeight - 0.5;
    }, { signal, passive: true });
    canvas.addEventListener('webglcontextlost', () => {
      this.root.classList.add('still');
      this.stage = null;
    }, { signal });
    this.root.classList.add('playing');
  }

  /** The browser works out the colors of the theme. */
  private sceneOf(part: HTMLElement): Scene {
    const probe = part.appendChild(document.createElement('i'));
    const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const colors = new Float32Array(12);
    for (let i = 0; i < 4; i++) {
      probe.style.color = `var(--tile-${i})`;
      paint.fillStyle = getComputedStyle(probe).color;
      paint.fillRect(0, 0, 1, 1);
      paint.getImageData(0, 0, 1, 1).data.subarray(0, 3).forEach((value, n) => (colors[i * 3 + n] = value / 255));
    }
    probe.remove();
    return { shape: part.dataset['film']!, side: Number(part.dataset['side'] ?? 0), colors };
  }

  /** How far the film is: 2.5 is halfway from the third shape to the fourth. A shape changes while its part comes in. */
  private place(): number {
    let place = 0;
    for (const part of this.parts.slice(1)) {
      place += Math.min(1, Math.max(0, (innerHeight * 0.95 - part.getBoundingClientRect().top) / (innerHeight * 0.8)));
    }
    return place;
  }

  private wake(): void {
    if (this.frame || !this.stage || !this.isSeen || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.play(now));
  }

  /** Nobody enjoys a film with a few pictures a second. Then the shapes only change with the scrolling. */
  private look(milliseconds: number): void {
    if (this.isCalm) return;
    this.late.push(milliseconds > 45);
    if (this.late.length > 16) this.late.shift();
    if (this.late.length < 16 || this.late.filter(Boolean).length < 12) return;
    this.root.classList.add('slow');
    this.isCalm = true;
  }

  private play(now: number): void {
    this.frame = 0;
    if (!this.stage || !this.isSeen || document.hidden) return;
    this.look(now - this.last);
    const passed = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const wanted = this.isCalm ? Math.round(this.place()) : this.place();
    this.at = this.at < 0 || this.isCalm ? wanted : this.at + (wanted - this.at) * (1 - Math.exp(-passed * 7));
    if (Math.abs(wanted - this.at) < 0.0005) this.at = wanted;
    const { pointer } = this;
    if (!this.isCalm) {
      this.time += passed;
      pointer.turn += (pointer.x * 0.5 - pointer.turn) * (1 - Math.exp(-passed * 4));
      pointer.tilt += (pointer.y * 0.22 - pointer.tilt) * (1 - Math.exp(-passed * 4));
    }
    const first = Math.min(Math.floor(this.at), this.scenes.length - 1);
    const from = this.scenes[first]!;
    this.stage.draw({
      from,
      to: this.scenes[first + 1] ?? from,
      way: this.scenes[first + 1] ? this.at - first : 0,
      turn: Math.sin(this.time * 0.16) * 0.4 + pointer.turn,
      tilt: pointer.tilt,
      time: this.time,
    });
    if (!this.isCalm) this.frame = requestAnimationFrame((next) => this.play(next));
  }
}
