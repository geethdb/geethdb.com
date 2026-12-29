import { Component, computed, signal } from '@angular/core';
import type { OnDestroy } from '@angular/core';

type Server = { name: string; isOn: boolean; x: number; y: number; sheets: string[] };
type Group = { name: string; servers: Server[]; primary: number | null };

/** The shore of an island, as a closed curve around the middle. */
function shore(size: number, seed: number): string {
  const around = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * 2 * Math.PI;
    const far = size * (1 + 0.1 * Math.sin(2 * a + seed) + 0.07 * Math.sin(3 * a + seed * 2.3) + 0.035 * Math.sin(5 * a + seed * 4.1));
    return `${(far * Math.cos(a)).toFixed(1)} ${(far * 0.9 * Math.sin(a)).toFixed(1)}`;
  });
  return `M${around.join('L')}Z`;
}
const SPOTS = [[50, 21], [18, 72], [82, 72]] as const;
const KINDS = [
  { name: 'One server', groups: 1, servers: 1 },
  { name: 'Three servers', groups: 1, servers: 3 },
  { name: 'Three groups of three', groups: 3, servers: 3 },
];

function build(kind: (typeof KINDS)[number]): Group[] {
  return Array.from({ length: kind.groups }, (_, g) => {
    const letter = kind.groups > 1 ? 'ABC'[g]! : '';
    const servers = Array.from({ length: kind.servers }, (_, i) => {
      const [x, y] = kind.servers === 1 ? [50, 46] : SPOTS[i]!;
      return { name: `${letter}${i + 1}`, isOn: true, x, y, sheets: [47, 39, 30, 21].map((size, n) => shore(size, g * 3 + i * 1.7 + n * 0.16)) };
    });
    return { name: letter, servers, primary: 0 };
  });
}

/** Servers to switch off and on. It follows the rules of docs/replicas.md: more than half of three have to run. */
@Component({
  selector: 'gd-harbor',
  template: `
    <div class="kinds" role="group" aria-label="How many servers">
      @for (kind of kinds; track kind.name; let i = $index) {
        <button type="button" [attr.aria-pressed]="i === at()" (click)="choose(i)">{{ kind.name }}</button>
      }
    </div>
    <div class="harbor" [class.many]="groups().length > 1" [class.single]="groups()[0]!.servers.length === 1">
      @for (group of groups(); track group.name; let g = $index) {
        <div class="group">
          <svg class="ways" viewBox="0 0 100 90" preserveAspectRatio="none" aria-hidden="true">
            @for (way of waysOf(group); track way.d) { <path [attr.d]="way.d" [class.flows]="way.flows" /> }
          </svg>
          @for (server of group.servers; track server.name; let i = $index) {
            <button type="button" class="server" [class.off]="!server.isOn" [class.primary]="group.primary === i"
              [style.left.%]="server.x" [style.top.%]="server.y" [attr.aria-pressed]="server.isOn"
              [attr.aria-label]="'Server ' + server.name + (group.primary === i ? ', the primary' : '')" (click)="toggle(g, i)">
              <svg viewBox="-60 -60 120 120" aria-hidden="true">
                @for (sheet of server.sheets; track $index) {
                  <g [attr.class]="'sheet s' + $index"><path class="shadow" transform="translate(4 6)" [attr.d]="sheet" /><path [attr.d]="sheet" /></g>
                }
                <g class="flag"><path class="pole" d="M0 0V-46" /><path class="cloth" d="M0-46 27-37 0-27z" /></g>
              </svg>
              <span>{{ server.isOn ? server.name : 'off' }}</span>
            </button>
          }
        </div>
      }
    </div>
    <p class="news" role="status">{{ news() }}</p>
  `,
})
export class Harbor implements OnDestroy {
  protected readonly kinds = KINDS;
  protected readonly at = signal(1);
  protected readonly groups = signal<Group[]>(build(KINDS[1]!));
  private readonly last = signal<{ group: number; server: number } | null>(null);
  private timers: ReturnType<typeof setTimeout>[] = [];

  protected readonly news = computed(() => {
    const all = this.groups();
    const last = this.last();
    if (!last) {
      if (all.length > 1) return 'Each group keeps a part of the data, three times. Click a server to switch it off.';
      if (all[0]!.servers.length > 1) return 'All three have every record. The one with the flag takes the changes. Click it to switch it off.';
      return 'One server has everything. Click it to switch it off.';
    }
    const group = all[last.group]!;
    const server = group.servers[last.server]!;
    const primary = group.primary === null ? null : group.servers[group.primary]!;
    const on = group.servers.filter((one) => one.isOn).length;
    const rest = all.length > 1 ? ' The other groups go on with their parts.' : '';
    if (group.servers.length === 1) {
      return server.isOn ? 'It is back, with everything that was confirmed.' : 'Nothing answers until it is back. With three servers, another one would take over.';
    }
    if (on < 2) {
      return `${on ? 'Only one of three is left. It cannot know whether the others are off or only out of reach, so nothing can be changed' : 'All three are off, so nothing answers'} until ${on ? 'another one' : 'two of them'} ${on ? 'is' : 'are'} back.${rest}`;
    }
    if (!primary) return `Server ${server.name} is ${server.isOn ? 'back' : 'off'}. Within one to two seconds, the others choose a new primary.`;
    if (server.isOn) return primary === server ? `Server ${server.name} is the primary now.` : `Server ${server.name} is back and gets what it has missed.`;
    return this.hasMoved ? `Server ${primary.name} has taken over. Every confirmed change is still there.` : `Server ${server.name} is off. Two of three are enough, so everything goes on.`;
  });
  private hasMoved = false;

  ngOnDestroy(): void {
    this.timers.forEach(clearTimeout);
  }

  protected choose(kind: number): void {
    this.timers.forEach(clearTimeout);
    this.at.set(kind);
    this.last.set(null);
    this.groups.set(build(KINDS[kind]!));
  }

  protected toggle(g: number, i: number): void {
    const wasPrimary = this.groups()[g]!.primary === i;
    this.hasMoved = wasPrimary;
    this.change(g, (group) => {
      group.servers[i] = { ...group.servers[i]!, isOn: !group.servers[i]!.isOn };
      const on = group.servers.filter((one) => one.isOn).length;
      // Without most of the others, a primary is none any more.
      if (wasPrimary || on * 2 <= group.servers.length) group.primary = null;
    });
    this.last.set({ group: g, server: i });
    this.timers.push(setTimeout(() => this.elect(g), 1500));
  }

  private elect(g: number): void {
    const group = this.groups()[g]!;
    const on = group.servers.filter((one) => one.isOn).length;
    if (group.primary !== null || on * 2 <= group.servers.length) return;
    this.change(g, (one) => (one.primary = one.servers.findIndex((server) => server.isOn)));
  }

  private change(g: number, how: (group: Group) => void): void {
    this.groups.update((all) =>
      all.map((group, i) => {
        if (i !== g) return group;
        const copy = { ...group, servers: [...group.servers] };
        how(copy);
        return copy;
      }),
    );
  }

  /** Lines between the servers. Changes flow from the primary to the others. */
  protected waysOf(group: Group): { d: string; flows: boolean }[] {
    const [a, b, c] = group.servers;
    if (!a || !b || !c) return [];
    return [[a, b], [a, c], [b, c]].map((pair) => {
      const from = pair.findIndex((one) => group.servers.indexOf(one!) === group.primary);
      const [x, y] = from === 1 ? [pair[1]!, pair[0]!] : [pair[0]!, pair[1]!];
      return { d: `M${x.x} ${x.y * 0.9}L${y.x} ${y.y * 0.9}`, flows: from >= 0 && x.isOn && y.isOn };
    });
  }
}
