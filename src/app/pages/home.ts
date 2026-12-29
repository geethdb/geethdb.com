import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { about } from '../about.ts';
import { GROUPS } from '../guides/made/index.ts';
import { highlight } from '../highlight.ts';
import { SearchButton } from '../parts/finder.ts';
import { Harbor } from '../parts/harbor.ts';
import { SOUNDINGS } from '../parts/soundings.ts';
import { DOWNLOADS, NAMES, READY, systemOf, VERSION } from '../release.ts';
import type { System } from '../release.ts';

/** Real questions and what geethdb answered. All of them ask the same small database. */
const ASKED = [
  {
    name: 'SQL',
    guide: 'queries',
    language: 'sql',
    says: 'Tables, joins, windows and transactions. Decimals are exact, down to the last digit.',
    question: `SELECT u.name, count(*) AS orders, sum(o.total) AS spent
FROM users u JOIN orders o ON o.user_id = u.id
GROUP BY u.name
ORDER BY spent DESC`,
    answer: `name   orders  spent
-----  ------  -----
Ada         2  84.40
Bob         2  61.90
Grace       1  12.25`,
  },
  {
    name: 'Documents',
    guide: 'queries',
    language: 'js',
    says: 'Queries in the style of MongoDB, on the very same table.',
    question: `db.orders.find({total: {$gt: 40}}, {item: 1, total: 1})
  .sort({total: -1})`,
    answer: `{item: "Compass", total: 64.50}
{item: "Lantern", total: 42.00}`,
  },
  {
    name: 'Jobs',
    guide: 'jobs',
    language: 'sql',
    says: 'Map, reduce and join over whole tables, on every core and every computer of a cluster. Page ranking is one step.',
    question: `FROM orders
| JOIN users u ON u.id = user_id
| REDUCE sum(total) AS spent BY u.city AS city
| SORT BY spent DESC`,
    answer: `city    spent
------  -----
Porto   96.65
Bergen  61.90`,
  },
  {
    name: 'Search',
    guide: 'search',
    language: 'sql',
    says: 'By words, by similar vectors, or by both at once. The best fit comes first.',
    question: `SEARCH guides FOR 'primary member' SHOW title, score`,
    answer: `title                    score
--------  --------------------
Failover   1.549903412912372e0
Members   4.640709046129003e-1`,
  },
  {
    name: 'Answers',
    guide: 'answers',
    language: 'sql',
    says: 'Finds the passages that answer a question. With an AI of your choice, it writes the answer and quotes them.',
    question: `EXPLAIN ASK guides 'What happens if the primary fails?' TITLE title`,
    answer: `key  title     field  start  passage
---  --------  -----  -----  -------------------------------------------------
  1  Failover  body       1  If the primary fails, another member takes over.
  3  Members   body       1  Every member of a replica set holds all the data.`,
  },
];

/** Pictures of geeth navigator, made by itself with a small shop as the data. */
const VIEWS = [
  { name: 'Records', file: 'records', says: 'The records of a table with 1,240 orders, with fields to filter and sort them and buttons to import and export.' },
  { name: 'Query', file: 'query', says: 'A query that adds up the paid orders of each city, and its answer: six rows in about a millisecond.' },
  { name: 'Performance', file: 'performance', says: 'A table of how often each kind of work was done in the last hour, and how long it took.' },
];

const HARD = [
  { much: '3,000', of: 'per second', what: 'add a record, safe on the drive, 16 programs' },
  { much: '151', of: 'ms', what: 'add up 1,000,000 orders by day' },
  { much: '851', of: 'ms', what: 'rank the pages of 1,000,000 links' },
  { much: '8', of: 'ms', what: 'find the 10 most similar of 400,000 vectors, approximately' },
];

@Component({
  selector: 'gd-home',
  imports: [Harbor, RouterLink, SearchButton],
  template: `
    <section class="hero">
      <picture>
        <source media="(max-width: 60rem)" srcset="pictures/hero-tall.webp" />
        <img class="sea" src="pictures/hero.webp" width="2560" height="1440" alt="" fetchpriority="high" />
      </picture>
      <svg class="soundings" viewBox="0 0 2560 1440" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        @for (one of soundings; track $index) {
          <text [attr.x]="one[0]" [attr.y]="one[1]">{{ one[2] }}</text>
        }
      </svg>
      <div class="words">
        <h1>One database for every way you ask</h1>
        <p class="lead">geethdb answers SQL, document queries, big jobs and searches from the same data. It is a single program for
          Windows, Linux and Mac, and it brings its own app to look inside.</p>
        <p class="ways">
          @if (yours(); as yours) {
            <a class="button big" [href]="yours.link">Download for {{ names[yours.system] }}</a>
          } @else {
            <a class="button big" routerLink="/downloads">Download geethdb</a>
          }
          <a class="button big quiet" routerLink="/docs/getting-started">Get started</a>
        </p>
      </div>
      <div class="compass" role="group" aria-label="Ways to ask">
        <div class="plate"><div class="hole"><div class="hole"><div class="hole"></div></div></div></div>
        <svg viewBox="-200 -200 400 400" aria-hidden="true">
          @for (turn of turns; track turn) {
            <path class="tick" [attr.d]="turn % 45 ? (turn % 15 ? 'M0-138V-142' : 'M0-136V-145') : 'M0-133V-147'" [attr.transform]="'rotate(' + turn + ')'" />
          }
          @for (turn of [45, 135, 225, 315]; track turn) {
            <g [attr.transform]="'rotate(' + turn + ')'"><path class="point dim" d="M0-74 11-11 0 0z" /><path class="point" d="M0-74-11-11 0 0z" /></g>
          }
          @for (turn of [0, 90, 180, 270]; track turn) {
            <g [attr.transform]="'rotate(' + turn + ')'"><path class="point dim" d="M0-108 15-15 0 0z" /><path class="point" d="M0-108-15-15 0 0z" /></g>
          }
          <g class="needle fall" transform="translate(6 9)"><path [style.transform]="'rotate(' + turned() + 'deg)'" d="M0-122 17 0 0 92-17 0z" /></g>
          <g class="needle" [style.transform]="'rotate(' + turned() + 'deg)'">
            <path class="n1" d="M0-122V0H-17z" /><path class="n2" d="M0-122V0H17z" /><path class="s1" d="M0 92V0H-17z" /><path class="s2" d="M0 92V0H17z" />
          </g>
          <circle class="pin" r="7" />
        </svg>
        @for (one of asked; track one.name; let i = $index) {
          <button type="button" [style.left.%]="spots[i]![0]" [style.top.%]="spots[i]![1]" [attr.aria-pressed]="i === at()" (click)="turn(i)">{{ one.name }}</button>
        }
      </div>
    </section>

    <section class="ask" aria-label="A question and its answer">
      <div class="paper">
        @for (one of [now()]; track one.name) {
          <div class="question">
            <p>{{ one.says }}</p>
            <pre tabindex="0" aria-label="The question"><code [innerHTML]="question()"></code></pre>
            <p><a [routerLink]="['/docs', one.guide]">{{ one.name }} in the docs</a></p>
          </div>
          <div class="answer">
            <p>geethdb answers</p>
            <pre tabindex="0" aria-label="The answer"><code>{{ one.answer }}</code></pre>
          </div>
        }
      </div>
    </section>

    <section class="look" aria-labelledby="look">
      <div class="intro">
        <h2 id="look">Look inside, right in your browser</h2>
        <p>geeth navigator is part of the program. Start <code>geethdb serve</code> and open the address it shows. Browse and change
          records, run queries, and find out what is slow, in geethdb and in your own programs.
          <a routerLink="/docs/server">The server and Navigator</a></p>
      </div>
      <div class="tabs" role="group" aria-label="Screens of geeth navigator">
        @for (view of views; track view.file; let i = $index) {
          <button type="button" [attr.aria-pressed]="i === shown()" (click)="shown.set(i)">{{ view.name }}</button>
        }
      </div>
      @for (view of [views[shown()]!]; track view.file) {
        <picture>
          <source media="(prefers-color-scheme: dark)" [attr.srcset]="'pictures/navigator-' + view.file + '-dark.webp'" />
          <img [src]="'pictures/navigator-' + view.file + '-light.webp'" width="2006" height="1224" loading="lazy" [alt]="view.says" />
        </picture>
      }
    </section>

    <section class="grow" aria-labelledby="grow">
      <div class="intro">
        <h2 id="grow">Switch a server off. The others carry on.</h2>
        <p>Start with one computer. Three keep a full copy each, and if the primary fails, the others choose a new one: there is no arbiter
          to set up. When the data outgrows them, a cluster spreads it over more groups, and your programs still see one database.</p>
        <p><a routerLink="/docs/replicas">Replicas</a> <a routerLink="/docs/cluster">Clusters</a></p>
      </div>
      <gd-harbor />
    </section>

    <section class="safe" aria-labelledby="safe">
      <h2 id="safe">Locked unless you open it</h2>
      <dl>
        <div><dt>On the drive</dt><dd>A new database is encrypted from the start, and so are its backups.
          <a routerLink="/docs/encryption">Encryption</a></dd></div>
        <div><dt>On the way</dt><dd>Everything between computers goes through TLS 1.3, and servers prove who they are to each other.
          <a routerLink="/docs/server" fragment="how-servers-talk-to-each-other">Connections</a></dd></div>
        <div><dt>For people</dt><dd>Everyone signs in with rights of their own, and a journal tells who did what.
          <a routerLink="/docs/users">Users</a></dd></div>
        <div><dt>After a mistake</dt><dd>Backups save every change within a minute, and bring back any moment.
          <a routerLink="/docs/backups">Backups</a></dd></div>
      </dl>
    </section>

    <section class="speed" aria-labelledby="speed">
      <h2 id="speed">How fast it is on one PC</h2>
      <p class="most"><strong>130,000</strong> <span>records found by their key each second, by 16 programs at once</span></p>
      <ul>
        @for (one of hard; track one.what) {
          <li><strong>{{ one.much }} <small>{{ one.of }}</small></strong> <span>{{ one.what }}</span></li>
        }
      </ul>
      <p class="small">About what we measured on a desktop PC with Windows. Your numbers will differ.</p>
    </section>

    <section class="read" aria-labelledby="read">
      <div class="intro">
        <h2 id="read">Everything is written down</h2>
        <p>From the first table to a cluster, and down to the bytes on the drive.</p>
        <gd-search-button />
      </div>
      <ul>
        @for (group of groups; track group.title) {
          <li>
            <h3>{{ group.title }}</h3>
            @for (guide of group.guides; track guide.name) { <a [routerLink]="['/docs', guide.name]">{{ guide.title }}</a> }
          </li>
        }
      </ul>
    </section>

    <section class="last" aria-labelledby="last">
      <img class="sea" src="pictures/deep.webp" width="2560" height="1100" alt="" loading="lazy" />
      <div>
        <h2 id="last">Make your first database</h2>
        <p>One file to unpack, nothing to install. Version {{ version }}.</p>
        <p class="ways"><a class="button big" routerLink="/downloads">All downloads</a>
          <a class="button big quiet" routerLink="/docs/getting-started">Getting started</a></p>
      </div>
      <div class="note">
        <h3>Before you rely on it</h3>
        <p>geethdb is young. It is tested by stopping it at every step, by damaging its files and by comparing its answers with
          those of SQLite. No expert from outside has checked its security yet, and it has not been through a power cut of a real
          computer. Do not keep the only copy of anything important in it. <a routerLink="/docs/files">Exporting</a> writes one
          that you can read without geethdb.</p>
      </div>
    </section>
  `,
})
export class Home {
  protected readonly version = VERSION;
  protected readonly names = NAMES;
  protected readonly soundings = SOUNDINGS;
  protected readonly turns = Array.from({ length: 72 }, (_, i) => i * 5);
  protected readonly asked = ASKED;
  protected readonly views = VIEWS;
  protected readonly hard = HARD;
  protected readonly groups = GROUPS;
  /** Where the ways to ask are around the compass, in percent. */
  protected readonly spots = ASKED.map((_, i) => {
    const angle = (i / ASKED.length) * 2 * Math.PI;
    return [50 + 42.5 * Math.sin(angle), 50 - 42.5 * Math.cos(angle)] as const;
  });
  protected readonly at = signal(0);
  protected readonly turned = signal(0);
  protected readonly shown = signal(0);
  protected readonly now = computed(() => ASKED[this.at()]!);
  private readonly system = signal<System | null>(null);
  protected readonly yours = computed(() => READY && DOWNLOADS.find((one) => one.there && one.system === this.system()));
  private readonly safe = inject(DomSanitizer);
  protected readonly question = computed(() =>
    this.safe.bypassSecurityTrustHtml(highlight(this.now().question, this.now().language)),
  );

  constructor() {
    about(
      'geethdb: one database for every way you ask',
      'A database for SQL, documents, jobs over large data, search and caching. One program for Windows, Linux and Mac.',
    );
    afterNextRender(() => this.system.set(systemOf(navigator.userAgent)));
  }

  /** The needle takes the shorter way around. */
  protected turn(to: number): void {
    const angle = (to / ASKED.length) * 360;
    this.turned.update((now) => now + ((((angle - now) % 360) + 540) % 360) - 180);
    this.at.set(to);
  }
}
