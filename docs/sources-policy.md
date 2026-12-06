# Source policy

Sources are listed explicitly in `pipeline/sources.yaml`. The crawler identifies itself as `atelier-taste-bot`, observes robots.txt on each request and spaces requests to the same host by at least one second. It reads public product feeds and structured page data. The catalog links to the merchant's product page and image URLs. Images used in memory for visual processing are discarded after the run. Local seed contact sheets are excluded from Git.

Store operators can open an issue titled **Remove source** with the store domain and a link that verifies their connection to the business. Maintainers set `optOut: true`, regenerate data to remove the source's catalog entries and active price history, and respond in the issue. The crawler checks robots.txt on each run and skips requests that it cannot verify. The full user agent is `atelier-taste-bot/0.1 (+https://github.com/Icey000/atelier-taste)`; remove requests go to that repository's issues.
