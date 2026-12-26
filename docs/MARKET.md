# 插件分发与目录收录

**状态（2026-12-27）：[GitHub 源码仓库](https://github.com/jiwangyihao/dsh-search-fallback)已公开。本项目尚未发布 npm 包、未向商店投稿、未上架。** npm 上的无作用域包 `dsh-search-fallback` 由 `jipika` 发布，非本项目。请勿安装或引用该包。待确认 npm 作用域与发布授权后，再更新包清单及以下投稿草案。

## DSH Go 社区市场

[DSH Go](https://github.com/ccch1mneyyy/dsh-Go) 是社区客户端。[dsh-go-market](https://github.com/ccch1mneyyy/dsh-go-market#readme) 是该客户端维护的市场，不代表 DeepSeek 官方认证。它只接受已在公共 npm 发布的精确 SemVer，不接受 Git 地址、范围或 `latest`。

### 发布前：检查本包

- 对照 `package.json`：独立实现，许可证 `MPL-2.0`，ESM，Node.js `>=22.22`，无必需运行依赖。保留真实的 `engines.dsh` 范围；不要将声明范围写成实测矩阵。
- 用 `npm pack --dry-run --ignore-scripts` 检视拟打包文件。确认 `dsh.bundle.patch` 指向包内的 `cordis.patch.yml`，插件入口及其引用文件、语言资源、图标和许可证齐全；排除凭据、个人路径和调试记录。说明查询会发送到哪些外部服务及回退条件。

### 发布后：只在市场仓提交一个文件

1. 将 `PACKAGE` 设为已获授权并发布的完整作用域包名，`VERSION` 设为精确版本。运行 `npm view "${PACKAGE:?}@${VERSION:?}" name version repository.url gitHead dist.integrity --json --registry=https://registry.npmjs.org/`。核对包名、版本、源码仓库 `jiwangyihao/dsh-search-fallback`、发布提交和发布 tarball 的 SHA-512 完整性。未同步或无法核实时停止，不改用同名包或浮动版本。
2. Fork 市场仓，按实际包名新增 `plugins/@scope__package.json`（将 `/` 替换为 `__`）。下列 `@scope/package` 仅为占位符，投稿前须替换为核验过的包名与版本。

```json
{
  "name": "@scope/package",
  "version": "0.1.0",
  "title": { "en": "Search fallback", "zh": "搜索回退" },
  "summary": { "en": "Search the public web with bounded fallback across providers.", "zh": "在多个来源之间按有限次数回退，搜索公开网页。" },
  "category": "search",
  "tags": ["web-search"]
}
```

3. 对照 [JSON Schema](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/schema/plugin.schema.json) 和 [分类表](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/schema/taxonomy.json)：前五项必填，标题与摘要均须含非空 `en`，语言键小写，受控标签最多四个且不重复。不得自填 `tier`、`risk`、`integrity`、`platforms` 或 `dshGo`。
4. 在已准备好依赖的市场仓运行 `node scripts/check.mjs plugins/@scope__package.json`。这是联网检查：核对 npm 压缩包 SHA-512、实际包清单、补丁、OSI 许可和安全公告。压缩或展开超过 50 MiB、命中高危或严重公告等会拒收；网络访问会被标记，不等于拒收或安全背书。
5. 向市场仓 `main` 发单文件 PR，查看 [检查工作流](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/.github/workflows/check.yml) 的 `market/catalog` 结果。按当前规则合格投稿自动 squash 合并。同步后在 [线上索引](https://dl.chimneys.ai/market/index.json) 核对包名、版本，并查看 [静态报告](https://ccch1mneyyy.github.io/dsh-go-market/audit.json)。升级时修改原条目的版本，不追加历史条目。

## DeepSeek Harness 官方机制

[官方指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.md) 明确 **DSH 不预置索引源**。未查到面向第三方的统一官方目录投稿入口。实验插件 **Custom plugin indexes** 提供的是读取机制：用户在「插件 → 发现 → 添加索引源」填写可信的 HTTPS 索引地址，例如上述 DSH Go 线上索引。添加第三方源不等于获得官方收录。

如需自行维护目录，可按[参考生成器](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/plugin-market-generator/README.md)将已发布的 npm 包名或公开 HTTPS Git 仓库地址逐行写入输入列表。生成完整 `format: 1` 索引后，用[官方验证库](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/util/plugin-market-index/README.md) 的 `parseMarketIndex` 传入解析后的 JSON 和索引 URL；按错误路径修正，再将索引与图标一起静态托管。此检查验证索引结构，不验证插件运行行为。

## 其他发现渠道

[官方 README](https://github.com/deepseek-ai/deepseek-harness#readme) 建议在公开插件仓库添加 [`dsh-plugin`](https://github.com/topics/dsh-plugin) 话题；Discussions 用于反馈，并非上架申请。[第三方 dsh-plugin-index](https://github.com/tkr520521/dsh-plugin-index#readme) 按该话题抓取并分类，是否出现取决于其抓取时间和规则，不保证实时收录。
