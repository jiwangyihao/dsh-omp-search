# 插件分发与目录收录

**[dsh-omp-search@0.1.0](https://www.npmjs.com/package/dsh-omp-search/v/0.1.0) 已发布到 npm。** DSH Go 社区市场已提交[单文件 PR #963](https://github.com/ccch1mneyyy/dsh-go-market/pull/963)，实际收录以线上索引为准。

### 0.1.0 发布核验

- [发布提交](https://github.com/jiwangyihao/dsh-omp-search/commit/38c650dbc00a47595aabcc037a206367004f59ff)：`38c650dbc00a47595aabcc037a206367004f59ff`。
- [官方 tarball](https://registry.npmjs.org/dsh-omp-search/-/dsh-omp-search-0.1.0.tgz) 与本地发布包字节一致，16 个文件与发布提交逐一比对通过；隔离安装后成功注册 `search_fallback`。
- `dist.shasum`：`c6d8fa3732c960d573e907e34fdd7efdc8696ac0`
- `dist.integrity`：`sha512-BUGcMZiqr4z4i1qBGZVxCu5ObosnXQh/Qua+cj2GTuWp0rjragQnSxfQiW4PRZ+ekMxl8HuSIooVjIwh0agqmg==`

## DSH Go 社区市场

[DSH Go](https://github.com/ccch1mneyyy/dsh-Go) 是社区客户端。[dsh-go-market](https://github.com/ccch1mneyyy/dsh-go-market#readme) 是该客户端维护的市场，不代表 DeepSeek 官方认证。它只接受已在公共 npm 发布的精确 SemVer，不接受 Git 地址、范围或 `latest`。

### 发布前：检查本包

- 对照 `package.json`：独立实现，许可证 `MPL-2.0`，ESM，Node.js `>=22.22`，无必需运行依赖。保留真实的 `engines.dsh` 范围；不要将声明范围写成实测矩阵。
- 用 `npm pack --dry-run --ignore-scripts` 检视拟打包文件。确认 `dsh.bundle.patch` 指向包内的 `cordis.patch.yml`，插件入口及其引用文件、语言资源、图标和许可证齐全；排除凭据、个人路径和调试记录。说明查询会发送到哪些外部服务及回退条件。

### 发布后：只在市场仓提交一个文件

1. 运行 `npm view dsh-omp-search@0.1.0 name version repository.url gitHead dist.integrity --json --registry=https://registry.npmjs.org/`。核对包名、版本、源码仓库 `jiwangyihao/dsh-omp-search`、发布提交和发布 tarball 的 SHA-512 完整性；无法核实时停止。
2. Fork 市场仓，新增 `plugins/dsh-omp-search.json`。以下是 0.1.0 已提交的条目内容。

```json
{
  "name": "dsh-omp-search",
  "version": "0.1.0",
  "title": { "en": "DSH OMP Search", "zh": "DSH OMP 多源搜索" },
  "summary": { "en": "Search the public web with bounded fallback across providers.", "zh": "在多个来源之间按有限次数回退，搜索公开网页。" },
  "category": "search",
  "tags": ["web-search"]
}
```

3. 对照 [JSON Schema](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/schema/plugin.schema.json) 和 [分类表](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/schema/taxonomy.json)：前五项必填，标题与摘要均须含非空 `en`，语言键小写，受控标签最多四个且不重复。不得自填 `tier`、`risk`、`integrity`、`platforms` 或 `dshGo`。
4. 在已准备好依赖的市场仓运行 `node scripts/check.mjs plugins/dsh-omp-search.json`。这是联网检查：核对 npm 压缩包 SHA-512、实际包清单、补丁、OSI 许可和安全公告。压缩或展开超过 50 MiB、命中高危或严重公告等会拒收；网络访问会被标记，不等于拒收或安全背书。
5. 向市场仓 `main` 发单文件 PR，查看 [检查工作流](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/.github/workflows/check.yml) 的 `market/catalog` 结果。按当前规则合格投稿自动 squash 合并。同步后在 [线上索引](https://dl.chimneys.ai/market/index.json) 核对包名、版本，并查看 [静态报告](https://ccch1mneyyy.github.io/dsh-go-market/audit.json)。升级时修改原条目的版本，不追加历史条目。

## DeepSeek Harness 官方机制

[官方指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.md) 明确 **DSH 不预置索引源**。未查到面向第三方的统一官方目录投稿入口。实验插件 **Custom plugin indexes** 提供的是读取机制：用户在「插件 → 发现 → 添加索引源」填写可信的 HTTPS 索引地址，例如上述 DSH Go 线上索引。添加第三方源不等于获得官方收录。

如需自行维护目录，可按[参考生成器](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/plugin-market-generator/README.md)将已发布的 npm 包名或公开 HTTPS Git 仓库地址逐行写入输入列表。生成完整 `format: 1` 索引后，用[官方验证库](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/util/plugin-market-index/README.md) 的 `parseMarketIndex` 传入解析后的 JSON 和索引 URL；按错误路径修正，再将索引与图标一起静态托管。此检查验证索引结构，不验证插件运行行为。

## 其他发现渠道

[官方 README](https://github.com/deepseek-ai/deepseek-harness#readme) 建议在公开插件仓库添加 [`dsh-plugin`](https://github.com/topics/dsh-plugin) 话题；Discussions 用于反馈，并非上架申请。[第三方 dsh-plugin-index](https://github.com/tkr520521/dsh-plugin-index#readme) 按该话题抓取并分类，是否出现取决于其抓取时间和规则，不保证实时收录。
