import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import type { Post } from './posts/made/index.ts';
import { VERSION } from './release.ts';

type Data = Record<string, unknown>;
type More = { data?: (site: string) => Data[]; picture?: string; date?: string };

/** Tells the tab, search engines and previews of links what a page is about. tools/online.ts makes the sitemap of it. */
@Injectable({ providedIn: 'root' })
export class About {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly page = inject(DOCUMENT);

  /** `path` is the page's only address, such as `docs/search/`. Without one, search engines leave the page out. */
  set(title: string, description: string, path: string | null, { data, picture = 'pictures/share.jpg', date }: More = {}): void {
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });

    const link = this.page.querySelector('link[rel=canonical]')!;
    const site = link.getAttribute('data-site')!;
    link.setAttribute('href', site + (path ?? ''));
    this.meta.updateTag({ property: 'og:url', content: site + (path ?? '') });
    this.meta.updateTag({ property: 'og:image', content: site + picture });
    this.meta.updateTag({ property: 'og:type', content: date ? 'article' : 'website' });
    if (date) this.meta.updateTag({ property: 'article:published_time', content: date });
    else this.meta.removeTag('property="article:published_time"');
    if (path === null) this.meta.updateTag({ name: 'robots', content: 'noindex' });
    else this.meta.removeTag('name="robots"');

    this.page.getElementById('data')?.remove();
    if (!data) return;
    const script = this.page.createElement('script');
    script.id = 'data';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': data(site) }).replaceAll('<', '\\u003c');
    this.page.head.appendChild(script);
  }
}

/** Where the company is. */
export const ADDRESS = { street: '1431 Mohican Trl', city: 'Waukesha', state: 'WI', zip: '53189' };

const owner = (site: string): Data => ({
  '@type': 'Organization',
  '@id': `${site}company/#geeth`,
  name: 'Geeth LLC',
  url: `${site}company/`,
  logo: `${site}touch-icon.png`,
  address: {
    '@type': 'PostalAddress',
    streetAddress: ADDRESS.street,
    addressLocality: ADDRESS.city,
    addressRegion: ADDRESS.state,
    postalCode: ADDRESS.zip,
    addressCountry: 'US',
  },
});
const wayTo = (site: string, ...steps: [name: string, path: string][]): Data => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, path], n) => ({ '@type': 'ListItem', position: n + 1, name, item: site + path })),
});

/** What geethdb is, for the first page. */
export const program = (site: string, description: string): Data[] => [
  { '@type': 'WebSite', name: 'geethdb', url: site, publisher: owner(site) },
  {
    '@type': 'SoftwareApplication',
    name: 'geethdb',
    description,
    url: site,
    image: `${site}pictures/share.jpg`,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Windows, Linux, macOS',
    softwareVersion: VERSION,
    softwareHelp: `${site}docs/`,
    publisher: owner(site),
  },
];

/** A guide, and the way to it. */
export const guideData = (site: string, name: string, title: string, description: string): Data[] => [
  {
    '@type': 'TechArticle',
    headline: title,
    description,
    url: `${site}docs/${name}/`,
    image: `${site}pictures/share.jpg`,
    inLanguage: 'en',
    author: owner(site),
    publisher: owner(site),
  },
  wayTo(site, ['Docs', 'docs/'], [title, `docs/${name}/`]),
];

const story = (site: string, post: Post): Data => ({
  '@type': 'BlogPosting',
  headline: post.title,
  description: post.description,
  url: `${site}blog/${post.name}/`,
  image: `${site}pictures/blog/${post.name}.jpg`,
  datePublished: post.date,
  inLanguage: 'en',
  author: owner(site),
  publisher: owner(site),
});
export const postData = (site: string, post: Post): Data[] => [story(site, post), wayTo(site, ['Blog', 'blog/'], [post.title, `blog/${post.name}/`])];
export const blogData = (site: string, description: string, posts: Post[]): Data[] => [
  { '@type': 'Blog', name: 'The blog of geethdb', description, url: `${site}blog/`, publisher: owner(site), blogPost: posts.map((post) => story(site, post)) },
];

export const companyData = (site: string, description: string, family: { name: string; link: string; says: string }[]): Data[] => [
  {
    ...owner(site),
    description,
    brand: family.map((one) => ({ '@type': 'Brand', name: one.name, description: one.says, ...(one.link && { url: one.link }) })),
  },
];
