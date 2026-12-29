import { afterNextRender, DestroyRef, Directive, effect, ElementRef, inject, input } from '@angular/core';

/** How strongly the needle is pulled, and how much it is slowed down. It goes a little too far and then settles. */
const PULL = 80;
const BRAKE = 8;
/** After so many milliseconds without the mouse, it points to what was chosen again. */
const PATIENCE = 2500;

/** From one direction to another, the short way round. */
const between = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/**
 * Lets the needle of a compass follow the mouse while it is in the same section. Over a button, or with the keyboard on
 * one, the needle points to that. Without a mouse, or if somebody wants less motion, it only turns to what was chosen.
 */
@Directive({ selector: '[gdCompass]' })
export class Compass {
  /** Which of the buttons was chosen. They are around the compass at the same distances. */
  readonly gdCompass = input.required<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private angle = 0;
  private speed = 0;
  /** How far the plate leans towards the mouse, from -1 to 1. */
  private readonly lean = { x: 0, y: 0 };
  private buttons: HTMLElement[] = [];
  private isLive = false;
  private frame = 0;
  private before = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The mouse on the page, as long as it matters. */
  private mouse: { x: number; y: number } | null = null;
  private over: HTMLElement | null = null;
  /** The middle and the size of the compass on the page. Scrolling does not change them. */
  private middle: { x: number; y: number; size: number } | null = null;

  constructor() {
    const destroyed = inject(DestroyRef);
    effect(() => {
      this.gdCompass();
      this.wake();
    });
    afterNextRender(() => destroyed.onDestroy(this.listen()));
  }

  private listen(): () => void {
    const [host, area] = [this.host, this.host.closest('section')!];
    const stop = new AbortController();
    const passive = { passive: true, signal: stop.signal };
    this.buttons = [...host.querySelectorAll('button')];

    area.addEventListener('pointermove', (event) => {
      if (!this.isLive || event.pointerType !== 'mouse') return;
      this.mouse = { x: event.pageX, y: event.pageY };
      this.over = this.buttons.find((button) => button.contains(event.target as Node)) ?? null;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.rest(), PATIENCE);
      this.wake();
    }, passive);
    area.addEventListener('pointerleave', () => this.rest(), passive);
    host.addEventListener('focusin', () => this.wake(), passive);
    host.addEventListener('focusout', () => this.wake(), passive);

    const sizes = new ResizeObserver(() => (this.middle = null));
    sizes.observe(area);
    let isSeen = false;
    const wants = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const change = () => {
      this.isLive = isSeen && wants.matches;
      host.classList.toggle('live', this.isLive);
      if (!this.isLive) this.rest();
    };
    wants.addEventListener('change', change, passive);
    const sight = new IntersectionObserver(([entry]) => {
      isSeen = entry!.isIntersecting;
      change();
    });
    sight.observe(host);
    return () => {
      stop.abort();
      sizes.disconnect();
      sight.disconnect();
      clearTimeout(this.timer);
      cancelAnimationFrame(this.frame);
    };
  }

  /** Forgets the mouse. */
  private rest(): void {
    clearTimeout(this.timer);
    this.mouse = this.over = null;
    this.wake();
  }

  private wake(): void {
    if (!this.buttons.length) return;
    if (this.isLive) {
      this.frame ||= requestAnimationFrame((now) => this.step((this.before = now)));
      return;
    }
    // The stylesheet turns it, if it turns at all.
    cancelAnimationFrame(this.frame);
    this.frame = this.speed = this.lean.x = this.lean.y = 0;
    this.angle += between(this.angle, this.wanted());
    this.show();
  }

  /** Where the needle has to point, in degrees from the top. */
  private wanted(): number {
    const to = (button: number) => (button / this.buttons.length) * 360;
    if (this.over) return to(this.buttons.indexOf(this.over));
    if (this.mouse) {
      const { x, y } = this.away();
      // In the very middle, every direction is as good as the last one.
      return Math.hypot(x, y) < 0.08 ? this.angle : (Math.atan2(x, -y) * 180) / Math.PI;
    }
    const focused = this.buttons.findIndex((button) => button.matches(':focus-visible'));
    return to(focused < 0 ? this.gdCompass() : focused);
  }

  /** How far the mouse is from the middle, in sizes of the compass. */
  private away(): { x: number; y: number } {
    if (!this.mouse) return { x: 0, y: 0 };
    if (!this.middle) {
      const { left, top, width, height } = this.host.getBoundingClientRect();
      this.middle = { x: left + scrollX + width / 2, y: top + scrollY + height / 2, size: width || 1 };
    }
    const { x, y, size } = this.middle;
    return { x: (this.mouse.x - x) / size, y: (this.mouse.y - y) / size };
  }

  private step(now: number): void {
    this.frame = 0;
    const time = Math.min((now - this.before) / 1000, 1 / 30);
    this.before = now;
    // In small steps, so that it moves the same on every screen.
    const parts = Math.max(1, Math.ceil(time * 240));
    const goal = this.wanted();
    for (let n = 0; n < parts; n++) {
      this.speed += (between(this.angle, goal) * PULL - this.speed * BRAKE) * (time / parts);
      this.angle += this.speed * (time / parts);
    }
    const away = this.away();
    let isStill = Math.abs(between(this.angle, goal)) < 0.05 && Math.abs(this.speed) < 0.5;
    for (const side of ['x', 'y'] as const) {
      const wanted = Math.max(-1, Math.min(1, away[side]));
      this.lean[side] += (wanted - this.lean[side]) * (1 - Math.exp(-6 * time));
      isStill &&= Math.abs(wanted - this.lean[side]) < 0.002;
    }
    if (isStill && time > 0) {
      this.speed = 0;
      this.angle = this.angle + between(this.angle, goal);
    }
    this.show();
    if (!isStill || time === 0) this.frame = requestAnimationFrame((next) => this.step(next));
  }

  private show(): void {
    const { host, lean } = this;
    host.querySelectorAll<SVGElement>('.turns').forEach((part) => (part.style.transform = `rotate(${this.angle.toFixed(2)}deg)`));
    const [plate, rose, fall] = ['.plate', 'svg', '.fall'].map((name) => host.querySelector<HTMLElement>(name)!);
    // What is higher comes nearer to the mouse, and the shadow falls to the other side.
    plate!.style.translate = `${(lean.x * 5).toFixed(2)}px ${(lean.y * 5).toFixed(2)}px`;
    rose!.style.translate = `${(lean.x * 8).toFixed(2)}px ${(lean.y * 8).toFixed(2)}px`;
    fall!.style.transform = `translate(${(6 - lean.x * 7).toFixed(2)}px, ${(9 - lean.y * 7).toFixed(2)}px)`;
  }
}
