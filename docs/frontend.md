# Frontend (`web/`)

A mobile-first PWA in plain ES modules: no build step. `web/` is deployed to GitHub Pages as-is.

## Run locally

```sh
python -m http.server 8810 --bind 127.0.0.1 --directory web
```

Open http://127.0.0.1:8810. ES modules need http; opening `index.html` from disk will not work.
The service worker is skipped on localhost so code changes show up immediately; add `?sw=1` to test offline caching.

## Layout

| Path | Purpose |
|---|---|
| `index.html` | Shell: top bar, mobile tab bar, sheet |
| `css/app.css` | Editorial look, light / dark, phone layout below 760px |
| `js/main.js` | Boot, routing (`#discover` `#style` `#list` `#onboarding`), global events |
| `js/data.js` | Reads `data/index.json` → catalog, int8 vectors, seeds, prices, labels (see `docs/data-contract.md`) |
| `js/store.js` | On-device storage (IndexedDB + localStorage mirror), backup import / export |
| `js/model.js` | Recommender: visual prototype + attribute preference + novelty + budget + bought-item dedupe, MMR, taste profile, style archetypes |
| `js/config.js` | Product constants: votes, category slots, budgets, colour relations, archetype weights |
| `js/i18n.js` | Chinese and English copy |
| `js/components.js` | Swipe card, vote bar, style card, item sheet |
| `js/share.js` | Renders the style card as a 1080×1440 PNG (system share sheet, else download) |
| `js/views/*` | Onboarding, Discover, My style, Shortlist, Settings |
| `sw.js`, `manifest.webmanifest`, `assets/` | PWA |

## Notes

- Items whose `attrs.category` is `unknown` are kept in the catalog (row order must match `embeddings.bin`) but never recommended or used as seeds; in practice they are mostly non-apparel.
- Share-card images are drawn onto a canvas, so only images served with CORS headers can be used (`imagesCors`).
- No user data ever leaves the browser.
