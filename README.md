# Atelier — read your taste in 20 swipes

**English** · [中文](README.zh.md)

Atelier is a style app for people who would rather buy a few right things than scroll forever. Swipe through 20 pieces, get a style card that says *what* you like and *why*, then get 10 explained picks a day, price-drop alerts on your shortlist, and a check on whether an outfit works next to your partner's.

No account. No tracking. Your swipes never leave your phone.

![Swipe, get a style card, get daily picks](docs/screenshots/phone-en.jpg)

**Live demo:** https://icey000.github.io/atelier-taste/ — works on any phone; "Add to Home Screen" installs it like an app.

## What it does

| | |
|---|---|
| **20-swipe onboarding** | Seeds are picked by farthest-point sampling in a visual embedding space, so 20 swipes cover as much of the style space as possible. |
| **A style card you'd actually share** | An archetype (*Parisian Prep*, *Heritage Workwear*, *Quiet Luxury*…), a one-line formula built from what is over-represented in your likes, your palette, and your top pieces — exported as a 1080×1440 image. |
| **Every pick explains itself** | A match percentile, the liked piece it most resembles, and the attributes pushing it up or down. |
| **Dress as a pair** | Add the colours your partner wears; every piece is rated *echo*, *complement*, *anchor* or *clash* against them. |
| **Shortlist, not a cart** | Want / bought / dropped. Prices are re-checked nightly; drops are flagged. Bought pieces suppress near-duplicates. |
| **Bilingual, light and dark, offline-capable PWA** | Chinese and English, installable, works without a connection once loaded. |

![Every recommendation explains itself](docs/screenshots/desktop-en.jpg)

## How it works

```mermaid
flowchart LR
  subgraph Nightly["GitHub Actions · nightly, CPU only"]
    S[sources.yaml<br/>allow-listed stores] --> D[Discover<br/>Shopify feeds · JSON-LD · sitemaps<br/>robots.txt, 1 req/s per host]
    D --> L[Label<br/>title rules + FashionSigLIP zero-shot<br/>non-apparel rejected]
    L --> E[Embed<br/>768-d FashionSigLIP → int8]
    E --> P[Seeds · prices · 30-day lows]
  end
  P --> W[(Static files<br/>~0.5 MB gzipped)]
  W --> G[GitHub Pages]
  G --> B
  subgraph B["Your browser"]
    R[Recommender<br/>visual prototype + attribute lift<br/>+ novelty + budget → MMR] <--> I[(IndexedDB<br/>swipes · shortlist · partner)]
  end
```

There is no application server. The pipeline publishes a catalog, quantized image embeddings and prices as static files; ranking runs entirely in the browser (about 15 ms for ~500 items).

**The recommender**, in short:

- **Visual signal.** A taste prototype is the rating-weighted mean of liked embeddings, minus 0.4× the disliked prototype.
- **Attribute signal.** Per-attribute preference (category, colour, collar, fabric, fit, pattern, brand) shrunk toward your own average, so rarely-seen attributes don't look artificially good when you reject more than you like.
- **Your reasons count.** Tagging *collar* or *fabric* as the reason you liked something up-weights that dimension.
- **Exploration and diversity.** A novelty bonus for the top candidates, then MMR so the next card is never a near-twin of the last three.
- **The style profile** uses lift (observed vs. expected likes per attribute), not average scores.

## Run it locally

```sh
python -m http.server 8810 --directory web
```

Open http://127.0.0.1:8810. The repository already contains a built catalog. To rebuild it, see [docs/pipeline.md](docs/pipeline.md).

## Repository

| Path | |
|---|---|
| `web/` | The app: plain ES modules, no build step ([docs/frontend.md](docs/frontend.md)) |
| `web/data/` | Published catalog, embeddings, seeds, prices ([data contract](docs/data-contract.md)) |
| `pipeline/` | Crawl → label → embed → seeds → prices, with a JSON Schema release check |
| `.github/workflows/` | Nightly build and GitHub Pages deploy |
| `tests/`, `tools/scan_private.py` | Offline tests and a privacy scan that runs before every deploy |

## Data and privacy

- Product data comes from brands' public product feeds and structured page data. Images are linked, never re-hosted. Store owners can ask to be removed: see the [source policy](docs/sources-policy.md).
- Everything you do in the app is stored only in your browser. Export a backup from Settings before switching devices. See [privacy](docs/privacy.md).

## Roadmap

- Paste any product link to add it to your shortlist
- Partner mode by share link: both swipe the same seeds, compare results
- Push notifications for price drops
- More regions and stores

## How this was built

I designed the product and the system and directed two AI coding agents: Claude built the frontend and recommender, Codex built the data pipeline. Each round was planned as a written spec with acceptance criteria and verified before the next began; the build and acceptance reports are in [docs/BUILD_REPORT.md](docs/BUILD_REPORT.md).

## License

MIT
