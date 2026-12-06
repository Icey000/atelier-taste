# Atelier

Atelier builds a static catalog of public merchandise for a browser-based style app. See [中文说明](README.zh.md).

Use Python 3.11. The pinned CPU requirements target Linux (including WSL). Create a repository-local virtual environment and activate it before running the build or the tests.

```sh
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m pipeline.build --line all --fixtures tests/fixtures --out pipeline/out/fixtures --state pipeline/out/fixtures-state
python -m unittest discover -s tests -v
python tools/scan_private.py
```

To run just the offline build and tests in native Windows PowerShell, install the smaller test dependency set in a local virtual environment.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install numpy pillow pyyaml requests filelock jsonschema protego
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The live crawler needs `protego` to enforce `robots.txt`. If it is absent, the `robots.txt` test is skipped and the other tests still run when their dependencies are installed.

Run `python -m pipeline.build --line all --sources pipeline/sources.yaml --out web/data` to build the live catalog. Set `HF_HOME` to reuse a model cache. The price-only command is `python -m pipeline.prices --line all --out web/data`. Use a separate state directory when validating fixture data.

To reclassify an existing release without crawling, run `python -m pipeline.replay --observations path/to/observations.json` with the matching build observations and the cached model and tokenizer. The replay uses the catalog's stored embeddings and previously confirmed images. Build and replay write rejection reasons to `pipeline/out/debug/rejected.jsonl` by default.

The [data contract](docs/data-contract.md) covers the artifacts. The [source policy](docs/sources-policy.md) explains how stores can request removal. The frontend is integrated separately.
