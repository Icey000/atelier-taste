# Atelier

Atelier builds a static catalog of public merchandise for a browser-based style app. See [中文说明](README.zh.md).

Use Python 3.11. Install the pinned requirements, then run the offline build into a temporary directory before trying the live catalog.

```sh
python -m pip install -r requirements.txt
python -m pipeline.build --line all --fixtures tests/fixtures --out pipeline/out/fixtures --state pipeline/out/fixtures-state
python -m unittest discover -s tests -v
python tools/scan_private.py
```

Run `python -m pipeline.build --line all --sources pipeline/sources.yaml --out web/data` to build the live catalog. Set `HF_HOME` to reuse a model cache. The price-only command is `python -m pipeline.prices --line all --out web/data`. Use a separate state directory when validating fixture data.

The [data contract](docs/data-contract.md) covers the artifacts. The [source policy](docs/sources-policy.md) explains how stores can request removal. The frontend is integrated separately.
