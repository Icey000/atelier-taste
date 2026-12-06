# Atelier 第三轮本地验收报告

## 结果

本机完成两次公开来源抓取，使用 Marqo FashionSigLIP 在 CPU 上生成 v2 数据。最终有货 921 件，达到每条线 300 件有货商品和 24 张种子图的验收要求。数据生成时间为 `2026-12-06T15:35:04Z`。

| 商品线 | 第一批商品 | 第二批原始商品 | 最终商品 | 最终有货 | 种子图 / CORS | 原始体积 | gzip |
|---|---:|---:|---:|---:|---:|---:|---:|
| 男装 | 278 | 568 | 536 | 536 | 24 / 24 | 1,002,883 B | 300,384 B |
| 女装 | 219 | 413 | 385 | 385 | 24 / 24 | 721,223 B | 218,696 B |

计入两条线公用的索引和标签以后，静态数据合计 1,727,546 B，分文件 gzip 后合计 520,496 B。

首轮部分站点的 robots.txt 返回 HTTP 429，相关站点当轮被跳过。第二轮将来源级并发从 12 调为 4，重新检查同一批来源。两批均受每来源 30 件上限约束。

整合时对照两次结构化观测，移除了第一批带入的 60 条超出服装范围的记录及其价格历史。对保留的 440 件首轮商品，逐件核对两轮量化行完全一致。

## 两轮耗时与量化精度

| 批次 | 总耗时 | 新编码 | 复用旧向量 |
|---|---:|---:|---:|
| 第一批 | 512.63 s | 497 | 0 |
| 第二批 | 537.39 s | 484 | 497 |

增量逻辑复用了已有商品向量。两轮可访问的来源范围不同，总耗时不能用来比较同一商品集的增量速度。

| 批次 | 商品线 | 随机配对数 | 平均绝对误差 | P95 | 最大绝对误差 |
|---|---|---:|---:|---:|---:|
| 1 | 男装 | 200 | 0.00275 | 0.00703 | 0.01282 |
| 1 | 女装 | 200 | 0.00264 | 0.00620 | 0.00732 |
| 2 | 男装 | 200 | 0.00258 | 0.00682 | 0.00923 |
| 2 | 女装 | 200 | 0.00237 | 0.00541 | 0.00696 |

向量按契约做 L2 归一化、乘 127 并取整。以上真实样本覆盖各轮新编码商品，抽样使用固定随机种子。
严格按每个抽样配对均低于 0.01 验收，第 1 批男装 0.01282超标。

## 种子图与价格

- 男装种子覆盖 10 个已知品类和 14 个已知颜色。移除超出范围的商品后，从两批已实际确认可访问的图片中重新选种子。欧元计价的有货商品价格范围为 €20–€655，其中 €30–€400 有 194 件。
- 女装种子覆盖 16 个已知品类和 13 个已知颜色。移除超出范围的商品后，从两批已实际确认可访问的图片中重新选种子。欧元计价的有货商品价格范围为 €3–€1495，其中 €30–€400 有 184 件。

两张本地验收图位于 `pipeline/out/seeds_men.jpg` 和 `pipeline/out/seeds_women.jpg`。原商品图仅在运行期间读入内存。价格历史使用 JSONL 保存带币种的 30 个 UTC 日期内的观测。

## 校验记录

- 私人目录开工前后逐文件比较 SHA-256 和修改时间。开工时 1334 个、完工检查时 1334 个，修改 0 个、删除 0 个、新增 0 个。快照排除了任务书规定的协作记录和任务文档。
- Python 3.11 的 9 项离线测试覆盖 Schema、三类来源适配器、robots.txt、来源退出、滚动最低价、种子图及已有向量复用。20 条人工夹具的品类和颜色各命中 20 条。
- 阻断 DNS 查询和 Socket 连接后，用同一套夹具重复构建五组。冷构建中位数 0.17 s，增量中位数 0.24 s。夹具使用轻量的合成向量，时间主要由本地输出与生成预览图组成。
- 以相同的 72 张合成图、同一 CPU 和同一真实模型做断网对照，首次 43.22 s，增量 0.39 s。增量复用 72 行，新编码 0 行。
- 真实商品用指定的 Qwen 环境运行。配置的 Linux x86_64 / Python 3.11 依赖已完成解析，工作流已通过 actionlint。
- 价格 CLI 用保存的同批观测重放，价格文件、历史和向量通过哈希一致性检查。公开版前端的现有数据模块已读取两条线的商品、种子图、向量和价格。

```text
Ran 9 tests
OK
Label regression: category 20/20, color 20/20
men: 536 catalog rows validated
women: 385 catalog rows validated
Privacy scan: 0 hit(s)
```

## 货源状态

表中的数字是适配器归一化后、图片和库存筛选前的候选件数。一件预检与正式批次的结果各自记录。

| 货源 | 第一批 | 第二批 |
|---|---|---|
| hast-paris | blocked / 0 / robots.txt HTTP 429 | ok / 22 |
| percival | blocked / 0 / robots.txt HTTP 429 | ok / 20 |
| corridor-nyc | ok / 26 | ok / 25 |
| drapeau-noir | ok / 30 | ok / 30 |
| bonnegueule | blocked / 0 / robots.txt HTTP 429 | ok / 27 |
| l-estrange-london | ok / 30 | ok / 28 |
| wax-london | ok / 30 | ok / 26 |
| portuguese-flannel | blocked / 0 / robots.txt HTTP 429 | ok / 30 |
| oliver-spencer | ok / 29 | ok / 29 |
| kestin | blocked / 0 / robots.txt HTTP 429 | ok / 26 |
| service-works | ok / 30 | ok / 26 |
| folk | blocked / 0 / robots.txt HTTP 429 | ok / 27 |
| isto | ok / 26 | ok / 26 |
| edmmond-studios | ok / 29 | ok / 26 |
| sons | ok / 27 | ok / 17 |
| form-thread | ok / 28 | ok / 28 |
| taylor-stitch | blocked / 0 / robots.txt HTTP 429 | ok / 26 |
| sunspel | blocked / 0 / robots.txt HTTP 429 | ok / 27 |
| battenwear | ok / 30 | ok / 30 |
| knickerbocker | blocked / 0 / robots.txt HTTP 429 | ok / 29 |
| hartford | blocked / 0 / robots.txt HTTP 429 | ok / 30 |
| pini-parma | blocked / 0 / robots.txt HTTP 429 | ok / 29 |
| norse-projects | blocked / 0 / robots.txt HTTP 429 | ok / 15 |
| soeur | blocked / 0 / robots.txt HTTP 429 | ok / 24 |
| rouje | blocked / 0 / robots.txt HTTP 429 | ok / 23 |
| balzac-paris | blocked / 0 / robots.txt HTTP 429 | ok / 24 |
| loulou-de-saison | blocked / 0 / robots.txt HTTP 429 | ok / 24 |
| margaux-lonnberg | blocked / 0 / robots.txt HTTP 429 | ok / 26 |
| baserange | ok / 30 | ok / 30 |
| skall-studio | ok / 27 | ok / 27 |
| aiayu | blocked / 0 / robots.txt HTTP 429 | ok / 25 |
| jann-june | ok / 25 | ok / 21 |
| not-perfect-linen | blocked / 0 / robots.txt HTTP 429 | ok / 30 |
| tradlands | ok / 26 | ok / 26 |
| kaarem | ok / 28 | ok / 28 |
| the-line-by-k | ok / 30 | ok / 30 |
| les-coyotes-de-paris | ok / 0 | ok / 0 |
| rita-row | ok / 17 | ok / 14 |
| paloma-wool | ok / 27 | ok / 25 |
| ninepine | blocked / 0 / robots.txt HTTP 429 | ok / 12 |
| mod-ref | blocked / 0 / robots.txt HTTP 429 | ok / 26 |
| a-bronze-age | ok / 24 | ok / 19 |

### 预检未纳入的来源

| 来源 | 预检状态 | 说明 |
|---|---|---|
| Universal Works | blocked | URL outside source allowlist |
| Asphalte | unsupported | HTTP 404 |
| Private White V.C. | ok | 单件预检可访问，未纳入本次价位范围候选 |
| Faguo | blocked | HTTP 403 |
| Musier Paris | blocked | URL outside source allowlist |
| Kowtow | blocked | URL outside source allowlist |
| Elizabeth Suzann | blocked | URL outside source allowlist |
| Ozma of California | ok | 单件预检可访问，未纳入本次价位范围候选 |
| Apiece Apart | unsupported | HTTP 404 |
| Alme Paris | blocked | disallowed by robots.txt |
| Thinking Mu | unsupported | list index out of range |
| Maison Cleo | unsupported | HTTP 404 |
| House of Dagmar | unsupported | HTTP 404 |
| Ganni | unsupported | HTTP 404 |
| Aday | blocked | robots.txt HTTP 423 |
| The September | unsupported | Expecting value: line 1 column 1 (char 0) |

另检查了 Universal Works 和 Musier Paris 的现行域名，两者的 robots.txt 均返回 HTTP 429。

## 本地交付与自动化

本地仓库包含 `pipeline/`、固定依赖、Schema、来源白名单、测试、隐私检查、价格历史、正式 v2 数据及 `web/` 占位页。适配器与通用向量工具按白名单提取，原有个人排序留在私用版。公开版开发数据与私人文件未纳入仓库。

Nightly 工作流配置为每天 03:00 UTC，支持手动执行，Ubuntu CPU 构建任务限时 45 分钟。构建缓存依赖和模型，价格步骤复用同批观测，通过校验后才提交有变化的数据。构建任务需要 `contents: write`。Pages 任务使用 `contents: read`、`pages: write` 和 `id-token: write`，由 Nightly 传入实际生成的提交。数据流水线没有额外的必需用户密钥。GitHub Actions 和 Pages 的实机执行待建立远程仓库后验证。

公开版前端由原开发流程迁入。第二阶段可复用现有来源适配器和向量接口做商品导入，并基于 JSONL 价格历史生成降价事件。

## 第四轮 · 服装入库清洗

第三轮的 921 件商品全部匹配到已保存的观测。第四轮用缓存中的 FashionSigLIP 文本原型和现有商品图向量重新打标，按商品 ID 对齐目录、向量、种子图和价格。保留商品的 827 行 int8 向量逐字节一致。未新增货源抓取，库存、价格和图片跨域仍采用原观测。种子图从已有首图可用记录的商品中重新挑选。

标题和商品类型先排除有明确证据的鞋履、配饰和家居商品。标题含义不明确时，零样本图像分类参与判断。新增 `suit` 与 `jumpsuit`，后者包含连体衣。原 `unknown` 商品中有 9 件确认是服装并入库。Aiayu 的现有目录同时包含服装和家居，本轮在来源配置中停用该品牌的混合供货源，移除的 25 件 Aiayu 商品包括 5 件服装。

| 商品线 | 清洗前 | 拒绝 | 最终有货 | 未知品类 | 种子图 |
|---|---:|---:|---:|---:|---:|
| 男装 | 536 | 51 | 485 | 0 | 24 |
| 女装 | 385 | 43 | 342 | 0 | 24 |

### 品类分布

| 品类 | 男装 | 女装 |
|---|---:|---:|
| `blazer` | 6 | 3 |
| `blouse` | 0 | 7 |
| `cardigan` | 7 | 11 |
| `coat` | 19 | 14 |
| `dress` | 0 | 46 |
| `jacket` | 77 | 22 |
| `jeans` | 7 | 2 |
| `jumpsuit` | 0 | 6 |
| `knit_polo` | 6 | 1 |
| `overshirt` | 60 | 2 |
| `shirt` | 86 | 17 |
| `shorts` | 4 | 4 |
| `skirt` | 0 | 20 |
| `suit` | 6 | 0 |
| `sweater` | 61 | 41 |
| `sweatshirt` | 6 | 3 |
| `tee` | 52 | 14 |
| `top` | 3 | 74 |
| `trousers` | 85 | 55 |

### 拒绝统计与抽样

94 件商品的逐条记录见本地 `pipeline/out/debug/rejected.jsonl`。下表按每件商品最先触发的拒绝规则计数。

| 原因 | 男装 | 女装 |
|---|---:|---:|
| 配饰 | 37 | 3 |
| 包袋及小皮件 | 4 | 15 |
| 鞋履 | 10 | 1 |
| 家居 | 0 | 18 |
| 礼品及美妆 | 0 | 1 |
| 来源停用 | 0 | 5 |

固定随机种子 146，从全部拒绝记录中无放回抽取 20 条。

| 商品线 | 商品标题 | 日志原因 |
|---|---|---|
| 女装 | Bedding and sheet set \| Dried herb | `title/home: bedding` |
| 男装 | Ecru medallion tie - Made in Italy | `title/accessory: tie` |
| 男装 | Tie - Stone Flannel | `title/accessory: tie` |
| 女装 | Pouch linen set of two \| Desert blush | `title/bag: pouch` |
| 女装 | Cotton senshu towel set of three \| Pure ecru | `title/home: towel` |
| 男装 | Pink micro pattern tie - Made in Italy | `title/accessory: tie` |
| 男装 | Tie - Flame Indigo | `title/accessory: tie` |
| 女装 | Pouch heavy poplin set of two \| Earth | `title/bag: pouch` |
| 男装 | Porte-carte en cuir bordeaux | `title/bag: porte-carte` |
| 女装 | Pouch heavy poplin set of two \| Lupine | `title/bag: pouch` |
| 男装 | Mocassins Osimo cognac | `title/footwear: mocassins` |
| 女装 | Le Coffret Bougies | `title/home: bougies` |
| 男装 | Sebago \| Boat Shoe \| Brown Gum | `title/footwear: shoe` |
| 男装 | Tie - Navy Melange Drill | `title/accessory: tie` |
| 男装 | Navy blue geometric tie - Made in Italy | `title/accessory: tie` |
| 女装 | LE PLAID NEPTUNE TOMATO | `title/home: le plaid` |
| 男装 | Clarks Originals \| Wallabee GORE-TEX \| Dark Olive Suede | `product type/footwear: footwear` |
| 女装 | Bedding and sheet set \| Cocoa | `title/home: bedding` |
| 女装 | Pouch champetra set of two \| Mix french blue | `title/bag: pouch` |
| 女装 | Aponi shirt check \| Evergreen | `source excluded` |

### 量化验收

新口径要求 P95 绝对误差小于 0.01，且最大绝对误差小于 0.02。第三轮两批实际编码的 4 组记录均达到新口径。第四轮复用了保存的 int8 向量，因此正式商品的误差沿用第三轮实测，测试夹具重新计算。

| 样本 | 商品线 | 配对数 | P95 | 最大绝对误差 | 结果 |
|---|---|---:|---:|---:|---|
| 第三轮第一批 | 男装 | 200 | 0.00703 | 0.01282 | 通过 |
| 第三轮第一批 | 女装 | 200 | 0.00620 | 0.00732 | 通过 |
| 第三轮第二批 | 男装 | 200 | 0.00682 | 0.00923 | 通过 |
| 第三轮第二批 | 女装 | 200 | 0.00541 | 0.00696 | 通过 |
| 第四轮离线夹具 | 男装 | 200 | 0.00601 | 0.00815 | 通过 |
| 第四轮离线夹具 | 女装 | 200 | 0.00626 | 0.00873 | 通过 |

### 测试与校验

Python 3.11 全量测试。

```text
test_expired_discontinued_and_opted_out_products_are_removed (test_pipeline.BuildTests.test_expired_discontinued_and_opted_out_products_are_removed) ... ok
test_fixture_end_to_end_and_incremental_without_a_connection (test_pipeline.BuildTests.test_fixture_end_to_end_and_incremental_without_a_connection) ... ok
test_quantization_limits_are_strict (test_pipeline.BuildTests.test_quantization_limits_are_strict) ... ok
test_rejected_new_and_legacy_rows_are_excluded_and_logged (test_pipeline.BuildTests.test_rejected_new_and_legacy_rows_are_excluded_and_logged) ... ok
test_replay_updates_the_index_and_preserves_vector_rows (test_pipeline.BuildTests.test_replay_updates_the_index_and_preserves_vector_rows) ... ok
test_rolling_window_tracks_low_and_source_removal (test_pipeline.BuildTests.test_rolling_window_tracks_low_and_source_removal) ... ok
test_seed_selection_requires_a_known_wearable_category (test_pipeline.BuildTests.test_seed_selection_requires_a_known_wearable_category) ... ok
test_robots_and_redirects (test_pipeline.DiscoveryTests.test_robots_and_redirects) ... ok
test_shopify_uses_stable_id_and_available_variant (test_pipeline.DiscoveryTests.test_shopify_uses_stable_id_and_available_variant) ... ok
test_sitemap_fallback_and_opt_out (test_pipeline.DiscoveryTests.test_sitemap_fallback_and_opt_out) ... ok
test_structured_listing_and_prices (test_pipeline.DiscoveryTests.test_structured_listing_and_prices) ... ok
test_title_and_catalog_metadata_regression (test_pipeline.LabelTests.test_title_and_catalog_metadata_regression) ... ok
test_title_and_image_admission (test_pipeline.LabelTests.test_title_and_image_admission) ... ok
test_title_has_priority_over_visual_and_shop_metadata (test_pipeline.LabelTests.test_title_has_priority_over_visual_and_shop_metadata) ... ok
test_bundled_icon_allowlist_enforces_paths_and_size (test_pipeline.PrivacyTests.test_bundled_icon_allowlist_enforces_paths_and_size) ... ok
Ran 15 tests in 1.670s
OK
Label regression: category 20/20, color 20/20
```

Qwen 环境使用临时目录中的 Schema 依赖，保持缺少 `protego` 的状态。只跳过 robots.txt 用例。

```text
test_expired_discontinued_and_opted_out_products_are_removed (test_pipeline.BuildTests) ... ok
test_fixture_end_to_end_and_incremental_without_a_connection (test_pipeline.BuildTests) ... ok
test_quantization_limits_are_strict (test_pipeline.BuildTests) ... ok
test_rejected_new_and_legacy_rows_are_excluded_and_logged (test_pipeline.BuildTests) ... ok
test_replay_updates_the_index_and_preserves_vector_rows (test_pipeline.BuildTests) ... ok
test_rolling_window_tracks_low_and_source_removal (test_pipeline.BuildTests) ... ok
test_seed_selection_requires_a_known_wearable_category (test_pipeline.BuildTests) ... ok
test_robots_and_redirects (test_pipeline.DiscoveryTests) ... skipped 'install protego to run robots.txt tests'
test_shopify_uses_stable_id_and_available_variant (test_pipeline.DiscoveryTests) ... ok
test_sitemap_fallback_and_opt_out (test_pipeline.DiscoveryTests) ... ok
test_structured_listing_and_prices (test_pipeline.DiscoveryTests) ... ok
test_title_and_catalog_metadata_regression (test_pipeline.LabelTests) ... ok
test_title_and_image_admission (test_pipeline.LabelTests) ... ok
test_title_has_priority_over_visual_and_shop_metadata (test_pipeline.LabelTests) ... ok
test_bundled_icon_allowlist_enforces_paths_and_size (test_pipeline.PrivacyTests) ... ok
Ran 15 tests in 1.715s
OK (skipped=1)
Label regression: category 20/20, color 20/20
```

两条线均通过发布模式校验。Node 通过本地 HTTP 加载 Claude 前端的数据与推荐模块，验证向量、价格和种子图并计算冷启动之后的推荐。

```text
men: 485 catalog rows validated
women: 342 catalog rows validated
men: 485 products, 24 seeds, 465 scored candidates
women: 342 products, 24 seeds, 322 scored candidates
Privacy scan: 0 hit(s)
```
