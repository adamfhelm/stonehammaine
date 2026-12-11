# express-server

> express server

## Build Setup

``` bash
# install dependencies
$ npm install

# serve with hot reload at localhost:3000
$ npm run dev

# build for production and launch server
$ npm run build
$ npm start

# generate static project
$ npm run generate
```

For detailed explanation on how things work, checkout [Nuxt.js docs](https://nuxtjs.org).

## Visitor site (stonehammaine.com)

The public site uses the `site` layout and the components in `components/site/`.
It does not use Vuetify, so its styling is independent of the admin and auth pages.

- `npm run site` starts just the Nuxt front end at http://localhost:3000, with no Express or MongoDB needed.
- Content (listings, events, menus, page text) lives in `content/`. See `content/README.md`.
- `pages/index.vue` is the homepage, `pages/_.vue` renders every section page defined in
  `content/pages.json`, and `pages/search.vue` is client-side search.
- Placeholder illustrations are in `static/images/placeholders/`. Replace them with real photos.
