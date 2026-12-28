# The website of geethdb

Made with Angular. Every page is built once and is then plain HTML, so nothing but a place for files is needed to run
it. The guides under `/docs` are made from [geethdb/docs](https://github.com/geethdb/docs) when the website is built.

## Work on it

You need [Node.js](https://nodejs.org) 24 or later, and the guides in the folder `docs` here or beside this folder.

```
git clone https://github.com/geethdb/docs.git
npm ci
npm start          # http://localhost:4200, with every change at once
npm run build      # the finished website in dist/website/browser
npm test           # looks at it in Edge or Chrome
```

## Put it online

GitHub does that by itself after every push to `main`, and once a day for new guides. Switch it on once: in the
settings of the repository, under Pages, choose **GitHub Actions** as the source. Then start the workflow `website` under
Actions.

For the address geethdb.com, enter it on the same page as the custom domain, and at the registrar of the domain:

| Type | Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153` |
| CNAME | `www` | `geethdb.github.io` |

Do not add the domain before it leads there: until then, GitHub would send every visitor to an address that does not
work.

For another host, run `npm run build` and `npm run online`, and take the folder `dist/website/browser`.

## New versions of geethdb

`packaging/publish.sh` of geethdb writes `src/app/release.json` with the sizes and checksums of the downloads.
