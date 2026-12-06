# Static catalog contract v2

The application fetches `web/data/index.json` relative to its site root. Its keys are `schema: 2`, UTC `generatedAt`, `model: {id, dim: 768, quant: "int8"}`, `lines` and `labels: "labels.json"`. Each enabled line, `men` or `women`, has `count` and the relative paths `catalog`, `embeddings`, `seeds` and `prices`.

- `<line>/catalog.json` is an array ordered identically to the embeddings. Each product has a stable `source:platform_id`, line, brand, source, title, URL, official image URLs, availability, `price: {amount, compareAt, currency}`, `attrs`, `conf`, and ISO date `firstSeen` and `lastSeen`. `imagesCors: true` requires a confirmed wildcard response header from the first image. Unsupported attributes use `unknown`. An absent original price is JSON null. See the [schema](../pipeline/schema/catalog.v2.json).
- `<line>/embeddings.bin` contains signed int8 elements in row-major order. Quantization rounds each component of the unit float32 vector multiplied by 127. Divide integer dot products by 127² to approximate cosine similarity. There is no header.
- `<line>/seeds.json` contains `{ids, method: "farthest-point", generatedAt}`. IDs refer to in-stock single garments with a known category and a reachable first image. Selection balances visual variety with category and color coverage and includes at most three products per brand. A line with fewer eligible candidates publishes the eligible subset. The release check requires 24 per line.
- `<line>/prices.json` contains `{checkedAt, items}`, keyed by product ID. Each value carries `amount`, `compareAt`, `available`, and `low30`, the minimum observed price in the last 30 UTC dates. A missing history has a null minimum.
- `labels.json` maps attribute names to English keys with `zh` and `en` labels, and `hex` for colors.

The live encoder pins one model revision and one tokenizer revision. The offline fixture model identifies itself in the index. Fixture output belongs in a separate directory.
