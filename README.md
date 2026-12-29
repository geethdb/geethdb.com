# The website of geethdb

Made with Angular. Every page is built once and is then plain HTML, so nothing but a place for files is needed to run
it. The guides under `/docs` are made from [geethdb/docs](https://github.com/geethdb/docs) when the website is built.

## Work on it

You need [Node.js](https://nodejs.org) 24 or later, the guides in the folder `docs` here or beside this folder, and
Geeth Theme in `../libs/theme`, as in the main project of geethdb.

```
git clone https://github.com/geethdb/docs.git
npm ci
npm start          # http://localhost:4200, with every change at once
npm run build      # the finished website in dist/website/browser
npm test           # looks at it in Edge or Chrome
```

The pictures `navigator-*.webp` show geeth navigator with made-up orders. All pictures are kept here, so the website can
be built without making them again.

## The look

Colors, shapes, typefaces and the panel at the top come from Geeth Theme (`@geeth.io/theme`): one import in
`src/main.ts` and the tag `<geeth-theme>` in `src/app/app.ts`. The website starts with the theme Kickblock. `src/theme.scss`
says what is taken from the library, and `src/styles.css` holds what only this website has. It works out all colors from
the chosen palette.

The film is in `src/app/film`: 2,800 tiles, each a record, that take another shape while somebody scrolls.

- `shapes.ts` has the shapes, and from where each is looked at.
- `stage.ts` draws them with WebGL, without a library.
- `film.ts` follows the scrolling and the mouse. A page uses it with `gdFilm`, a canvas, and parts with `data-shape`.

Without WebGL, the text is there without the film. For those who want less motion, the shapes change without moving.

## The blog

Each file in `posts` is a story, and its name becomes its address. It begins with these lines, and then its title:

```
---
description: 70 to 160 characters, for search engines and the list
date: 2026-12-29
shape: a shape of the film
field: hot, cool, deep, mild or plain
---
# The title
```

`node tools/share.ts` then draws its cover. The lists, the feed, the sitemap and everything for search engines follow by
themselves. Only write what has been measured or can be looked up, and link to the guide.

## The docs

The search of the docs runs in the browser of whoever searches. `npm run guides` prepares its texts, and
`src/app/find.ts` decides what comes first.

## The theme on GitHub

Geeth Theme is a private package on npm. GitHub needs a token to read it: on npmjs.com, make a granular access token that
can only **read** `@geeth.io/theme`. In the settings of this repository, under Secrets and variables → Actions, save it as
the secret `NPM_TOKEN`. Never write the token into a file. It runs out some day; the build then says that it needs a new
one, and the website that is online stays as it is.

For a newer version of the theme, sign in with `npm login`, then:

```
npm install --save-exact @geeth.io/theme@VERSION
```

Every branch other than `main` is built and tested as well, but does not go online.

## What search engines and AI assistants see

- **Titles and descriptions** of the guides are in `src/app/guides/found.ts`, those of the stories in `posts`, those of
  the other pages in the pages. A new guide works without an entry: then both come from the overview of the docs.
- **Structured data**, the only address of each page and its preview come from `src/app/about.ts`.
- **`npm run online`** writes `sitemap.xml`, `robots.txt`, `feed.xml`, and for AI assistants every guide and story as
  Markdown beside its page, a list of them (`llms.txt`) and all in one file (`llms-full.txt`).
- **`tools/announce.ts`** tells Bing and others about the pages after each publishing (IndexNow). It only works once the
  website has a domain of its own.
- **The preview pictures** of links are made by `node tools/share.ts`, after a change of the logo, the name or a story.

Search engines and assistants only look for `robots.txt` and `llms.txt` at the root of a domain, so these count once
geethdb.com leads here. Whether a page is shown is up to them.

Tell Google about the website in the [Search Console](https://search.google.com/search-console): add the domain, and
under Sitemaps the address of `sitemap.xml`.

## Put it online

GitHub does that by itself after every push to `main`, and once a day for changes of the docs. Switch it on once: in the
settings of the repository, under Pages, choose **GitHub Actions** as the source. Then start the workflow `website`
under
Actions.

For the address geethdb.com, enter it on the same page as the custom domain, and at the registrar of the domain:

| Type | Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153` |
| CNAME | `www` | `geethdb.github.io` |

Do not add the domain before it leads there: until then, GitHub would send every visitor to an address that does not
work.

For another host, run `npm run build` and `SITE=https://example.com/ npm run online`, and take the folder `dist/website/browser`.

## The downloads

The programs are not kept here. Until they are online somewhere else, the buttons lead to the placeholders in
`public/files`, and the page says so.

Put the real files into a folder, with these names, and upload them to a place that everyone can read, such as an S3
bucket:

`geethdb-windows-x64.zip`, `geethdb-linux-x64.tar.gz`, `geethdb-linux-arm64.tar.gz`, `geethdb-mac-arm64.tar.gz`,
`geethdb-mac-x64.tar.gz`, `SHA256SUMS`

Files that are missing are no problem: their buttons say "Not yet". The bucket has to let everyone read them, for
example with this policy, in S3 under **Permissions → Bucket policy**, after switching off **Block public access** for
this bucket. Use a bucket that has nothing else in it:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::BUCKET/geethdb/*"
    }
  ]
}
```

Then tell the website the version, the folder, and the address of the place:

```
npm run release 0.1.0 ../files https://BUCKET.s3.REGION.amazonaws.com/geethdb/
```

This writes `src/app/release.json` with the address, the sizes and the checksums. Commit and push it. After the first
time, `public/files` can go.

## Whose it is

Copyright 2026 Geeth LLC. All rights reserved. [NOTICE.txt](NOTICE.txt) says more.
