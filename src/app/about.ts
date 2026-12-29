import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { VERSION } from './release.ts';

type Data = Record<string, unknown>;

/** Tells the tab, search engines and previews of links what a page is about. tools/online.ts makes the sitemap of it. */
@Injectable({ providedIn: 'root' })
export class About {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly page = inject(DOCUMENT);

  /** `path` is the page's only address, such as `docs/search/`. Without one, search engines leave the page out. */
  set(title: string, description: string, path: string | null, data: (site: string) => Data[] = () => []): void {
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });

    const link = this.page.querySelector('link[rel=canonical]')!;
    const site = link.getAttribute('data-site')!;
    link.setAttribute('href', site + (path ?? ''));
    this.meta.updateTag({ property: 'og:url', content: site + (path ?? '') });
    if (path === null) this.meta.updateTag({ name: 'robots', content: 'noindex' });
    else this.meta.removeTag('name="robots"');

    this.page.getElementById('data')?.remove();
    const all = data(site);
    if (!all.length) return;
    const script = this.page.createElement('script');
    script.id = 'data';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': all }).replaceAll('<', '\\u003c');
    this.page.head.appendChild(script);
  }
}

const OWNER = { '@type': 'Organization', name: 'Geeth LLC' };

/** What geethdb is, for the first page. */
export const program = (site: string, description: string): Data[] => [
  { '@type': 'WebSite', name: 'geethdb', url: site, publisher: OWNER },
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
    publisher: OWNER,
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
    author: OWNER,
    publisher: OWNER,
  },
  {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Docs', item: `${site}docs/` },
      { '@type': 'ListItem', position: 2, name: title, item: `${site}docs/${name}/` },
    ],
  },
];
