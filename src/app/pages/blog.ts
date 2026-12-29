import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { About, blogData } from '../about.ts';
import { Film } from '../film/film.ts';
import { POSTS } from '../posts/made/index.ts';

@Component({
  selector: 'gd-blog',
  imports: [DatePipe, Film, RouterLink],
  template: `
    <div class="film strip" gdFilm>
      <div class="stage" aria-hidden="true"><canvas></canvas></div>
      <section class="hot" data-shape="documents" data-side="0.5">
        <div class="say">
          <h1>Blog</h1>
          <p class="lead">How geethdb works inside, what went wrong, and what we learned from it. <a href="feed.xml">Follow it as a feed</a></p>
        </div>
      </section>
    </div>
    <section class="band">
      <ul class="cards stories">
        @for (post of posts; track post.name; let isFirst = $first) {
          <li><a [routerLink]="['/blog', post.name]">
            <img [src]="'pictures/blog/' + post.name + '.jpg'" width="1200" height="630" [attr.loading]="isFirst ? null : 'lazy'" alt="" />
            <div><h2>{{ post.title }}</h2> <p>{{ post.description }}</p>
              <p class="small">{{ post.date | date: 'longDate' }} · {{ post.minutes }} min to read</p></div>
          </a></li>
        }
      </ul>
    </section>
  `,
})
export class Blog {
  protected readonly posts = POSTS;

  constructor() {
    const text = 'Stories from the making of geethdb: vector search, crash tests, caches, replica sets, relays, and answers of an AI that can be checked.';
    inject(About).set('Blog: how a database works inside · geethdb', text, 'blog/', { data: (site) => blogData(site, text, POSTS) });
  }
}
