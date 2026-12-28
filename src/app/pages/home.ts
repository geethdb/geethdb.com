import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { about } from '../about.ts';
import { highlight } from '../highlight.ts';
import { CONTOURS, LAND, SOUNDINGS } from '../parts/chart.ts';
import { DOWNLOADS, NAMES, systemOf, VERSION } from '../release.ts';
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

@Component({
  selector: 'gd-home',
  imports: [RouterLink],
  template: `
    <section class="hero">
      <svg class="chart" viewBox="0 0 1440 760" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        @for (line of contours; track line.depth) {
          <path class="depth" [class.shallow]="line.depth <= 10" [attr.d]="line.d" />
        }
        <path class="land" [attr.d]="land" />
        @for (one of soundings; track $index) {
          <text class="sounding" [attr.x]="one[0]" [attr.y]="one[1]">{{ one[2] }}</text>
        }
        <path class="course" d="M760 800 905 560 1010 470 1130 372" />
        <g class="rose" transform="translate(1130 372)">
          <circle r="118" /><circle r="104" />
          @for (turn of turns; track turn) {
            <path class="tick" [attr.d]="turn % 30 ? 'M0-104V-110' : 'M0-104V-118'" [attr.transform]="'rotate(' + turn + ')'" />
          }
          <path class="north" d="M0-92 15 0H-15z" />
          <path class="south" d="M0 92-15 0H15z" />
          <path class="across" d="M-60 0 0-9 60 0 0 9z" />
          <circle class="pin" r="4" />
        </g>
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
        <p class="small">Version {{ version }}. <a routerLink="/downloads">All systems</a></p>
      </div>
    </section>

    <section class="ask" aria-labelledby="ask">
      <h2 id="ask">Same data, five ways to ask</h2>
      <div class="tabs" role="group" aria-label="Ways to ask">
        @for (one of asked; track one.name; let i = $index) {
          <button type="button" [attr.aria-pressed]="i === at()" (click)="at.set(i)">{{ one.name }}</button>
        }
      </div>
      <div class="pair">
        <div>
          <p>{{ now().says }}</p>
          <pre tabindex="0" aria-label="The question"><code [innerHTML]="question()"></code></pre>
        </div>
        <div>
          <p class="hint">What geethdb answers</p>
          <pre tabindex="0" class="answer" aria-label="The answer"><code>{{ now().answer }}</code></pre>
          <p><a [routerLink]="['/docs', now().guide]">Read the guide</a></p>
        </div>
      </div>
    </section>

    <section class="look" aria-labelledby="look">
      <div>
        <h2 id="look">See what is in it</h2>
        <p>geeth navigator is part of the program. Start <code>geethdb serve</code> and open the address in your browser: look
          through records, change them, run queries, and find out what is slow.</p>
        <p>It also shows how your own programs are doing, once they send it their times.</p>
        <p><a routerLink="/docs/server">The server and Navigator</a></p>
      </div>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="pictures/navigator-dark.webp" />
        <img src="pictures/navigator-light.webp" width="1120" height="660" loading="lazy"
          alt="geeth navigator shows a table with 65 orders, with fields to filter and sort them and buttons to import and export." />
      </picture>
    </section>

    <section class="grow" aria-labelledby="grow">
      <h2 id="grow">Start with one computer, add more when you need them</h2>
      <ol>
        <li>
          <svg viewBox="0 0 200 110" aria-hidden="true"><circle class="first" cx="100" cy="55" r="13" /></svg>
          <h3>One computer</h3>
          <p>A folder with your data. Tables larger than memory are fine.</p>
          <a routerLink="/docs/getting-started">Getting started</a>
        </li>
        <li>
          <svg viewBox="0 0 200 110" aria-hidden="true">
            <path class="line" d="M100 26 58 86M100 26 142 86M58 86H142" />
            <circle class="first" cx="100" cy="26" r="13" /><circle cx="58" cy="86" r="13" /><circle cx="142" cy="86" r="13" />
          </svg>
          <h3>Three copies</h3>
          <p>If one computer fails, another takes over by itself. There is no arbiter.</p>
          <a routerLink="/docs/replicas">Replicas</a>
        </li>
        <li>
          <svg viewBox="0 0 200 110" aria-hidden="true">
            @for (x of [34, 100, 166]; track x) {
              <g [attr.transform]="'translate(' + x + ' 0)'">
                <path class="line" d="M0 36-19 70H19z" />
                <circle class="first" cy="36" r="8" /><circle cx="-19" cy="70" r="8" /><circle cx="19" cy="70" r="8" />
              </g>
            }
            <path class="line far" d="M34 92H166" />
          </svg>
          <h3>Many computers</h3>
          <p>A cluster spreads the data out. Your programs still see one database.</p>
          <a routerLink="/docs/cluster">Cluster</a>
        </li>
      </ol>
    </section>

    <section class="safe" aria-labelledby="safe">
      <h2 id="safe">Locked unless you open it</h2>
      <dl>
        <div><dt>On the drive</dt><dd>A new database is encrypted from the start, and so are its backups.
          <a routerLink="/docs/encryption">Encryption</a></dd></div>
        <div><dt>On the way</dt><dd>Everything between computers goes through TLS 1.3, and servers prove who they are to each other.
          <a routerLink="/docs/server" fragment="how-servers-talk-to-each-other">Connections</a></dd></div>
        <div><dt>For people</dt><dd>Each user has rights of their own, and a journal tells who did what.
          <a routerLink="/docs/users">Users</a></dd></div>
        <div><dt>After a mistake</dt><dd>Backups save every change within a minute, and bring back any moment.
          <a routerLink="/docs/backups">Backups</a></dd></div>
      </dl>
    </section>

    <section class="speed" aria-labelledby="speed">
      <div>
        <h2 id="speed">How fast it is on one PC</h2>
        <p>Measured by us on a desktop PC with Windows. Your numbers will differ.</p>
      </div>
      <div class="wide">
        <table>
          <tbody>
            <tr><th scope="row">Find a record by its key, 16 programs at once</th><td>about 150,000 per second</td></tr>
            <tr><th scope="row">Add a record, confirmed on the drive, 16 programs</th><td>about 1,700 per second</td></tr>
            <tr><th scope="row">Add up 1,000,000 orders by day, as a job</th><td>151 ms</td></tr>
            <tr><th scope="row">Rank the pages of 1,000,000 links</th><td>851 ms</td></tr>
            <tr><th scope="row">Find the 10 most similar of 400,000 vectors, approximate</th><td>8 ms</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="honest" aria-labelledby="honest">
      <h2 id="honest">Before you rely on it</h2>
      <p>geethdb is young. It is tested by stopping it at every step, by damaging its files and by comparing its answers with those
        of SQLite. No expert from outside has checked its security yet, and it has not been through a power cut of a
        real computer. Do not keep the only copy of anything important in it. <a routerLink="/docs/files">Exporting</a> writes one that you can read without geethdb.</p>
    </section>
  `,
})
export class Home {
  protected readonly version = VERSION;
  protected readonly names = NAMES;
  protected readonly contours = CONTOURS;
  protected readonly land = LAND;
  protected readonly soundings = SOUNDINGS;
  protected readonly turns = Array.from({ length: 36 }, (_, i) => i * 10);
  protected readonly asked = ASKED;
  protected readonly at = signal(0);
  protected readonly now = computed(() => ASKED[this.at()]!);
  private readonly system = signal<System | null>(null);
  protected readonly yours = computed(() => DOWNLOADS.find((one) => one.there && one.system === this.system()));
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
}
