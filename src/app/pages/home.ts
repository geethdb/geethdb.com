import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import type { SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { About, program } from '../about.ts';
import { Film } from '../film/film.ts';
import { GROUPS } from '../guides/made/index.ts';
import { highlight } from '../highlight.ts';
import { SearchButton } from '../parts/finder.ts';
import { POSTS } from '../posts/made/index.ts';
import { DOWNLOADS, NAMES, READY, systemOf, VERSION } from '../release.ts';
import type { System } from '../release.ts';

/** Real questions and what geethdb answered. All of them ask the same small database, and each has its shape in the film. */
const ASKED = [
  {
    name: 'SQL',
    title: 'Line them up as a table.',
    shape: 'table',
    side: 0.5,
    field: 'plain',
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
    title: 'Or fold them into documents.',
    shape: 'documents',
    side: -0.5,
    field: 'cool',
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
    title: 'Pile up all of them at once.',
    shape: 'bars',
    side: 0.5,
    field: 'deep',
    guide: 'jobs',
    language: 'sql',
    says: 'Map, reduce and join over whole tables and CSV files, on every core. Long ones go on in the background, even after a failure.',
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
    title: 'Or let the alike drift together.',
    shape: 'likeness',
    side: -0.5,
    field: 'mild',
    guide: 'search',
    language: 'sql',
    says: 'By words, by similar vectors, or by both at once. The best fit comes first.',
    question: `SEARCH guides FOR 'primary member' SHOW title, score`,
    answer: `title                    score
--------  --------------------
Failover   1.549903412912372e0
Members   4.640709046129003e-1`,
  },
];

/** Pictures of geeth navigator, made by itself with a small shop as the data. */
const VIEWS = [
  { name: 'Records', file: 'records', says: 'The records of a table with 1,240 orders, with fields to filter and sort them and buttons to import and export.' },
  { name: 'Query', file: 'query', says: 'A query that adds up the paid orders of each city, and its answer: six rows in about a millisecond.' },
  { name: 'Performance', file: 'performance', says: 'A table of how often each kind of work was done in the last hour, and how long it took.' },
];

/** From docs/benchmarks. */
const HARD = [
  { much: '15', of: 'ms', what: 'to search the words of 522,931 texts, 23 times faster than SQLite' },
  { much: '35', of: 'ms', what: 'to add up 1,000,000 orders by city, ten times faster than SQLite on one core' },
  { much: '98,000', of: 'per second', what: 'records by their key, for 16 programs at once' },
  { much: '2,600', of: 'per second', what: 'records added by 16 programs, each safe on the drive' },
];

@Component({
  selector: 'gd-home',
  imports: [Film, RouterLink, SearchButton],
  template: `
    <div class="film" gdFilm>
      <div class="stage" aria-hidden="true"><canvas></canvas></div>
      <section class="hot opening" data-shape="drum" data-side="0.46">
        <div class="say">
          <h1>One database for every way you ask</h1>
          <p class="lead">geethdb answers SQL, document queries, big jobs and searches from the same data. It is a single program for
            Windows, Linux and Mac.</p>
          <p class="ways">
            @if (yours(); as yours) {
              <a class="button big" [href]="yours.link">Download for {{ names[yours.system] }}</a>
            } @else {
              <a class="button big" routerLink="/downloads">Download geethdb</a>
            }
            <a class="button big quiet" routerLink="/docs/getting-started">Get started</a>
          </p>
          <p class="hint">Each tile is a record. Scroll, and the same ones answer in another way.</p>
        </div>
      </section>

      @for (one of asked; track one.name) {
        <section [class]="one.field" [attr.data-shape]="one.shape" [attr.data-side]="one.side" [class.right]="one.side < 0" [attr.aria-label]="one.name">
          <div class="say">
            <h2>{{ one.title }}</h2>
            <p class="lead">{{ one.says }}</p>
            <div class="asked">
              <pre tabindex="0" aria-label="The question"><code [innerHTML]="one.html"></code></pre>
              <pre class="answer" tabindex="0" aria-label="What geethdb answers"><code>{{ one.answer }}</code></pre>
            </div>
            <p class="more"><a [routerLink]="['/docs', one.guide]">{{ one.name }} in the docs</a>
              @if (one.name === 'Search') { <a routerLink="/docs/answers">Answers written by an AI, with quotes</a> }</p>
          </div>
        </section>
      }

      <section class="hot double">
        <div class="step" data-shape="copies" data-side="0.42">
          <div class="say">
            <h2>Keep three copies.</h2>
            <p class="lead">Every member of a replica set has all the data. The primary takes the changes, and confirms one when two of the
              three have it on their drives.</p>
          </div>
        </div>
        <div class="step" data-shape="failed" data-side="0.42">
          <div class="say">
            <h2>Lose one. The others carry on.</h2>
            <p class="lead">After one to two seconds without a sign of life, they choose a new primary by themselves. There is no arbiter to
              set up, and every confirmed change is still there.</p>
            <p class="more"><a routerLink="/docs/replicas">Replicas</a></p>
          </div>
        </div>
      </section>
      <section class="deep right" data-shape="groups" data-side="-0.48">
        <div class="say">
          <h2>Outgrow one computer.</h2>
          <p class="lead">A cluster spreads the data over more groups of servers. Queries, joins and indexes work across all of them, and your
            programs still see one database.</p>
          <p class="more"><a routerLink="/docs/cluster">Clusters</a></p>
        </div>
      </section>
      <section class="cool" data-shape="noise" data-side="0.48">
        <div class="say">
          <h2>To anyone else, noise.</h2>
          <p class="lead">A new database is encrypted from the start.</p>
          <dl>
            <div><dt>On the drive</dt><dd>The database and its backups are encrypted. <a routerLink="/docs/encryption">Encryption</a></dd></div>
            <div><dt>On the way</dt><dd>Between computers, everything goes through TLS 1.3.
              <a routerLink="/docs/server" fragment="how-servers-talk-to-each-other">Connections</a></dd></div>
            <div><dt>For people</dt><dd>Everyone signs in with rights of their own, and a journal tells who did what.
              <a routerLink="/docs/users">Users</a></dd></div>
            <div><dt>After a mistake</dt><dd>Backups save every change within a minute, encrypted, and bring back any moment.
              <a routerLink="/docs/backups">Backups</a></dd></div>
          </dl>
        </div>
      </section>
    </div>

    <section class="look band" aria-labelledby="look">
      <div class="intro">
        <h2 id="look">See it all in your browser</h2>
        <p class="lead">geeth navigator is part of the program. Start <code>geethdb serve</code> and open the address it shows: browse and
          change records, run queries, and find out what is slow. <a routerLink="/docs/server">The server and Navigator</a></p>
      </div>
      <div class="tabs" role="group" aria-label="Screens of geeth navigator">
        @for (view of views; track view.file; let i = $index) {
          <button type="button" [attr.aria-pressed]="i === shown()" (click)="shown.set(i)">{{ view.name }}</button>
        }
      </div>
      @for (view of [views[shown()]!]; track view.file) {
        <div class="shot">
          @for (mode of ['light', 'dark']; track mode) {
            <img [class]="'by-' + mode" [src]="'pictures/navigator-' + view.file + '-' + mode + '.webp'" width="2006" height="1224" loading="lazy" [alt]="view.says" />
          }
        </div>
      }
    </section>

    <section class="speed band deep" aria-labelledby="speed">
      <h2 id="speed" class="small-title">Measured on one PC</h2>
      <p class="most"><strong>7.8 ms</strong> <span>to find the 10 nearest of a million vectors, with none missed</span></p>
      <ul>
        @for (one of hard; track one.what) {
          <li><strong>{{ one.much }} <small>{{ one.of }}</small></strong> <span>{{ one.what }}</span></li>
        }
      </ul>
      <p class="more"><a routerLink="/docs/benchmarks">All benchmarks, how they were made, and where others are faster</a></p>
    </section>

    <section class="band" aria-labelledby="blog">
      <div class="across"><h2 id="blog">From the workshop</h2> <a routerLink="/blog">All stories</a></div>
      <ul class="cards">
        @for (post of posts; track post.name) {
          <li><a [routerLink]="['/blog', post.name]">
            <img [src]="'pictures/blog/' + post.name + '.jpg'" width="1200" height="630" loading="lazy" alt="" />
            <strong>{{ post.title }}</strong> <span>{{ post.description }}</span>
          </a></li>
        }
      </ul>
    </section>

    <section class="band read mild" aria-labelledby="read">
      <div class="intro">
        <h2 id="read">Everything is written down</h2>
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

    <section class="band last hot" aria-labelledby="last">
      <div>
        <h2 id="last">Make your first database</h2>
        <p class="lead">One file to unpack, nothing to install. Version {{ version }}.</p>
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
  protected readonly views = VIEWS;
  protected readonly hard = HARD;
  protected readonly groups = GROUPS;
  protected readonly posts = POSTS.slice(0, 3);
  protected readonly shown = signal(0);
  private readonly system = signal<System | null>(null);
  protected readonly yours = computed(() => READY && DOWNLOADS.find((one) => one.there && one.system === this.system()));
  protected readonly asked: ((typeof ASKED)[number] & { html: SafeHtml })[];

  constructor() {
    const safe = inject(DomSanitizer);
    this.asked = ASKED.map((one) => ({ ...one, html: safe.bypassSecurityTrustHtml(highlight(one.question, one.language)) }));
    const text = 'One database for SQL, documents, full-text and vector search, big data jobs and caching. A single program for Windows, Linux and Mac.';
    inject(About).set('geethdb: a database for SQL, documents and vectors', text, '', { data: (site) => program(site, text) });
    afterNextRender(() => this.system.set(systemOf(navigator.userAgent)));
  }
}
