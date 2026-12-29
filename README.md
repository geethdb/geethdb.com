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

The sea charts in `public/pictures` are drawn by `python tools/chart.py`. The pictures `navigator-*.webp` show geeth
navigator with made-up orders. All of them are kept here, so the website can be built without Python.

## The look

Colors, shapes, typefaces and the panel at the top come from Geeth Theme (`@geeth.io/theme`): one import in
`src/main.ts`
and the tag `<geeth-theme>` in `src/app/app.ts`. The website starts with the theme Fathomchart, which was made for it.
`src/theme.scss` says what is taken from the library. `src/styles.css` holds what only this website has: the chart, the
compass, the harbor and the layout of the pages. It works out all colors from the chosen palette.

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

## What search engines see

- **Titles and descriptions** of the guides are in `src/app/guides/found.ts`, those of the other pages in the pages. A
  new guide works without an entry: then both come from the overview of the docs.
- **Everything else** comes by itself: `src/app/about.ts` gives each page its only address, its preview and its
  structured data, and `npm run online` writes `sitemap.xml` and `robots.txt`.
- **The preview picture** of links is made by `node tools/share.ts`, after a change of the logo or the name.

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
