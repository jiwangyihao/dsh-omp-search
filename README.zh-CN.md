# DSH OMP 多源搜索 · `dsh-omp-search`

[English](README.md) · MPL-2.0 · 0.1.0

> 本插件参考 OMP 的搜索回退实现独立开发，**非 OMP 官方出品**。

> 在 DSH「插件 → 添加插件」中输入 `dsh-omp-search@0.1.0`。请核对 [npm 包](https://www.npmjs.com/package/dsh-omp-search/v/0.1.0)指向[本仓库](https://github.com/jiwangyihao/dsh-omp-search)。

## 安装

```sh
dsh plugin --profile web add dsh-omp-search@0.1.0
```

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。

Node 22.22+，DSH 宿主提供 @deepseek-ai/dsh-tools（实测 0.3.0-rc.4）。本地源码可先运行 npm install --ignore-scripts 安装同级依赖，再从插件 → 添加插件选择仓库目录。停用本插件即可回退，无需常驻服务。

## 调用与隐私

search_fallback({query: "Node.js releases site:nodejs.org"})。只提交公开查询，每个实际尝试的来源都会收到查询，public 会并发发送给五个站点。外部结果不可信，引用时附原始 URL。不覆盖原有 web_search 或 web_fetch。

## 配置

默认 parallel → exa → public → firecrawl → keenable → startpage → duckduckgo。可用宿主环境 DSH_SEARCH_ORDER=exa,keenable 或配置 priority 数组调整。只从宿主环境取 PARALLEL_API_KEY、EXA_API_KEY、FIRECRAWL_API_KEY，可选 KEENABLE_API_KEY。不要把凭据写入提示词或仓库。

public 并发查询 Startpage、Google、DuckDuckGo、Ecosia、Mojeek，按排名交错合并、去重；同次已试引擎不重复访问。缺密钥、超时（timeoutMs 默认 4500）、失败、空结果及域外结果自动回退；429 仅冷却对应引擎（cooldownMs 默认 60000 或 Retry-After）。取消即停。 公共 HTML 引擎失败或超时后在当前进程内单独冷却 30 秒；正常空结果、域外结果及用户取消不触发冷却。

## 输出与进度

最多 8 条。status=ok 命中，empty 至少一个来源有效返回空或域外结果，failed 全部不可用或失败。stage、sources[].engine、attempts[].reason、elapsedMs 显示实际来源、固定原因码和耗时。site:域名 匹配本域及子域。npm test 离线测试；npm run test:live 发送实网请求，可能产生费用。付费接口仅模拟验证；公共 HTML 可能受验证码、页面变动和网络限制。

独立实现，行为参考 [OMP v19.8.14 MIT](https://github.com/can1357/oh-my-pi/blob/v19.8.14/packages/coding-agent/src/web/search/index.ts#L404-L584)。DSH Go plugin-kit 工具卡按 MIT 保留 vendor/LICENSE。[商店投稿准备](docs/MARKET.md)。
