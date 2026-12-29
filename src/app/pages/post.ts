import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { About, postData } from '../about.ts';
import { Film } from '../film/film.ts';
import { Text } from '../parts/text.ts';
import { POSTS } from '../posts/made/index.ts';

@Component({
  selector: 'gd-post',
  imports: [DatePipe, Film, RouterLink, Text],
  template: `
    @for (one of [here()]; track one.name) {
      <div class="film strip" gdFilm>
        <div class="stage" aria-hidden="true"><canvas></canvas></div>
        <section [class]="one.field" [attr.data-shape]="one.shape" data-side="0.5">
          <div class="say">
            <p class="path"><a routerLink="/blog">Blog</a></p>
            <h1>{{ one.title }}</h1>
            <p>By <a routerLink="/company">Geeth LLC</a>, <time [attr.datetime]="one.date">{{ one.date | date: 'longDate' }}</time> · {{ one.minutes }} min to read</p>
          </div>
        </section>
      </div>
      <article class="story">
        <div class="text" [gdText]="html()"></div>
      </article>
    }
    <section class="band mild" aria-labelledby="more">
      <div class="across"><h2 id="more">Read on</h2> <a routerLink="/blog">All stories</a></div>
      <ul class="cards">
        @for (post of more(); track post.name) {
          <li><a [routerLink]="['/blog', post.name]">
            <img [src]="'pictures/blog/' + post.name + '.jpg'" width="1200" height="630" loading="lazy" alt="" />
            <strong>{{ post.title }}</strong> <span>{{ post.description }}</span>
          </a></li>
        }
      </ul>
    </section>
  `,
})
export class PostPage {
  readonly post = input.required<string>();
  readonly html = input.required<string>();
  private readonly at = computed(() => POSTS.findIndex((one) => one.name === this.post()));
  protected readonly here = computed(() => POSTS[this.at()]!);
  protected readonly more = computed(() => [1, 2, 3].map((n) => POSTS[(this.at() + n) % POSTS.length]!));

  constructor() {
    const about = inject(About);
    effect(() => {
      const post = this.here();
      const picture = `pictures/blog/${post.name}.jpg`;
      about.set(`${post.title} · geethdb`, post.description, `blog/${post.name}/`, { picture, date: post.date, data: (site) => postData(site, post) });
    });
  }
}
