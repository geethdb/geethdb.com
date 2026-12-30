import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { About, ADDRESS, companyData } from '../about.ts';
import { Film } from '../film/film.ts';
import { GITHUB } from '../release.ts';

/** What carries the name Geeth. Without a link, the address does not lead anywhere yet. */
export const FAMILY = [
  {
    name: 'geethdb',
    field: 'hot',
    link: '',
    address: 'geethdb.com',
    title: 'A database',
    says: 'SQL, documents, vectors, search and big jobs over the same data, in a single program for Windows, Linux and Mac. You are here.',
  },
  {
    name: 'Geeth Design',
    field: 'cool',
    link: 'https://geeth-design.github.io/geeth.design/',
    address: 'geeth.design',
    title: 'A design studio',
    says: 'Design anything on one canvas, in the browser: posters, documents, presentations, websites and precise drawings, alone or with others at the same time.',
  },
  {
    name: 'geeth.world',
    field: 'deep',
    link: 'https://geeth.world/',
    address: 'geeth.world',
    title: 'One way to sign in',
    says: 'Single sign-on and access management for every app that a company runs.',
  },
  {
    name: 'GEETH Consulting',
    field: 'mild',
    link: '',
    address: 'geeth.consulting',
    title: 'Business and technology',
    says: 'Consulting from Milwaukee, Wisconsin.',
  },
];

@Component({
  selector: 'gd-company',
  imports: [Film, RouterLink],
  template: `
    <div class="film strip" gdFilm>
      <div class="stage" aria-hidden="true"><canvas></canvas></div>
      <section class="cool" data-film="groups" data-side="0.5">
        <div class="say">
          <h1>Geeth LLC</h1>
          <p class="lead">The company that makes and owns geethdb, and three more things with the same name.</p>
        </div>
      </section>
    </div>
    <ul class="family">
      @for (one of family; track one.name) {
        <li [class]="one.field">
          <h2>{{ one.name }}</h2>
          <h3>{{ one.title }}</h3>
          <p>{{ one.says }}</p>
          <p class="more">@if (one.link) { <a [href]="one.link">{{ one.address }}</a> } @else { {{ one.address }} }</p>
        </li>
      }
    </ul>
    <section class="band facts" aria-labelledby="how">
      <h2 id="how">How we work on geethdb</h2>
      <dl>
        <div><dt>We say what is missing</dt><dd>Each guide names its limits. The <a routerLink="/docs/security">guide on security</a> says
          where geethdb is weakest, for those who want to check it.</dd></div>
        <div><dt>We publish what we lose</dt><dd>The <a routerLink="/docs/benchmarks">benchmarks</a> also show where others are faster, and come
          with the script to repeat them.</dd></div>
        <div><dt>We break it first</dt><dd>Each version is stopped at every step of its work and has its files damaged, before anybody gets it.
          <a routerLink="/blog/how-to-crash-a-database">How that works</a></dd></div>
        <div><dt>We own it</dt><dd>geethdb is property of Geeth LLC, all rights reserved. The licences of what others have made are in
          <a href="licences.txt">licences.txt</a>.</dd></div>
      </dl>
      <p class="lead">Something is wrong, or you would like to tell us something? <a [href]="github + '/issues'">Write to us on GitHub</a>, or send a letter:</p>
      <address>Geeth LLC<br>{{ address.street }}<br>{{ address.city }}, {{ address.state }} {{ address.zip }}<br>United States</address>
    </section>
  `,
})
export class Company {
  protected readonly family = FAMILY;
  protected readonly address = ADDRESS;
  protected readonly github = GITHUB;

  constructor() {
    const text = 'Geeth LLC makes geethdb, a database for SQL, documents and vectors. Also from us: Geeth Design, geeth.world and GEETH Consulting in Milwaukee, WI.';
    inject(About).set('Geeth LLC, the company behind geethdb', text, 'company/', { data: (site) => companyData(site, text, FAMILY) });
  }
}
