# SodaPeak 网站与管理后台

Next.js 网站，包含参考站的 10 个公开页面及新增视频推广落地页；Refine 管理内容，Supabase 提供数据库、登录和图片存储。

## 在线地址与交付状态

| 入口 | 地址 |
| --- | --- |
| 正式域名 | [sodapeak.xyz](https://sodapeak.xyz)（已绑定且 DNS 验证通过） |
| 备用访问地址 | [sodapeak-site.vercel.app](https://sodapeak-site.vercel.app) |
| 管理后台 | [进入后台](https://sodapeak.xyz/admin)（[备用入口](https://sodapeak-site.vercel.app/admin)） |
| GitHub 公开仓库 | [854771076/sodapeak-site](https://github.com/854771076/sodapeak-site) |
| 需求规格 Issue | [Issue #1](https://github.com/854771076/sodapeak-site/issues/1) |
| Vercel 项目 | [awsless-projects/sodapeak-site](https://vercel.com/awsless-projects/sodapeak-site) |

2026-12-09 已完成：全站复刻、真实 Supabase 接入、Refine 后台、私有图片预览与发布、GitHub 推送、CI 检查及 Vercel 部署。已绑定 `sodapeak.xyz` 与 `www.sodapeak.xyz`，正式环境的站点地址设为 `https://sodapeak.xyz`，DNS 验证已通过，下列记录作为维护参考。

已按要求创建项目管理员并单独交付账密；仓库不保存登录凭据。管理员邮箱目前为占位地址，无法接收邮件，后续应换成可接收邮件的地址。新增 Supabase 账户需要先按下文授予本项目成员权限。邮件邀请/重置的正式回调地址待配置，普通密码登录已完成测试。

## 自有域名 DNS

在域名服务商（当前 nameserver 为 GoDaddy）的 `sodapeak.xyz` DNS 页面添加或修改以下记录，TTL 使用默认值。以下目标来自 Vercel 对当前项目的实际推荐值。

| 类型 | 名称 | 目标 |
| --- | --- | --- |
| A | `@` | `216.198.79.1` |
| A | `@` | `64.29.17.1` |
| CNAME | `www` | `b78999092c6a1c37.vercel-dns-017.com` |

将同名的旧网站 A、AAAA 或 CNAME 记录替换为上表配置，保留邮箱等其他记录；无需更换 nameserver。`www` 在 Vercel 配置为 308 跳转到主域名。DNS 生效并通过 Vercel 校验后使用正式域名，生效前继续使用备用地址。

## 功能与架构

| 模块 | 已实现功能 |
| --- | --- |
| 公开网站 | 11 个页面、原站字体与图片、桌面/手机布局、FAQ、购买链接、404、SEO、sitemap、robots |
| 页面管理 | 可视化选择文字、桌面/手机预览、页面标题与搜索摘要 |
| 共享内容 | 产品、套餐价格、客户评价、FAQ、购买目标、支持邮箱、图片引用 |
| 素材库 | 上传、检索、替代文本、私有签名预览、发布转公开、删除保护 |
| 发布工作流 | 保存草稿、登录后预览、确认发布、版本检查、发布历史与操作记录 |
| 权限 | Supabase Auth、项目成员表、数据库 RLS、Storage 隔离、撤销成员后限制旧会话 |

技术栈：Next.js App Router、React、TypeScript、Refine、Supabase Auth/Postgres/Storage，GitHub Actions 验收，Vercel 托管。所有页面通过共享模板与内容字段渲染；参考站原始样式、图片及字体随仓库保存，运行时不加载参考站脚本。

网站渲染只读取 `site_state` 中的已发布快照；后台编辑独立的草稿表。管理员保存后可在 `/preview` 查看，点击“发布网站”才更新公开页面。HTML 输出经过清洗，网站运行不使用服务角色密钥。

## 本地运行

需要 Node.js 24.x、npm 和 Chrome（浏览器验收）。本地验收、CI 与 Vercel 统一使用 Node.js 24.x。

首次克隆后安装依赖：

```sh
git clone https://github.com/854771076/sodapeak-site.git
cd sodapeak-site
npm ci
```

首次配置环境文件（PowerShell）：

```powershell
Copy-Item .env.example .env.local
```

macOS/Linux 使用 `cp .env.example .env.local`。已有 `.env.local` 时保留原文件，避免覆盖已配置的连接。按下表填写配置后启动：

```sh
npm run dev
```

打开 `http://localhost:3000`，后台入口 `http://localhost:3000/admin`。

本机 `.env.local` 已连接用户指定的「通用项目」，其中密钥不会提交。`SUPABASE_CONTENT_ENABLED=true` 时公开页面读取已发布快照；设为 `false` 可浏览随代码保存的初始版本。

| 环境变量 | 用途与配置 |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | 本地 `http://localhost:3000`；Production 使用正式网站地址 |
| `NEXT_PUBLIC_SUPABASE_URL` | 通用项目 API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 项目 publishable key，供浏览器与服务器 RLS 请求使用 |
| `NEXT_PUBLIC_SUPABASE_SCHEMA` | `sodapeak` |
| `NEXT_PUBLIC_STORAGE_PUBLIC_BUCKET` | `sodapeak-public` |
| `NEXT_PUBLIC_STORAGE_PRIVATE_BUCKET` | `sodapeak-private` |
| `SUPABASE_CONTENT_ENABLED` | 已初始化数据库使用 `true` |
| `SUPABASE_SERVICE_ROLE_KEY` | 仅本地初始化、管理员授权和集成验收使用；不上传 Vercel |

新机器需从项目维护者处取得环境配置；GitHub 仓库不提供密钥。不连接 Supabase 时可浏览初始页面，管理后台需有效配置才能使用。

## 已接入资源

| 资源 | 配置 |
| --- | --- |
| Supabase 项目 | 通用项目 / `dnxsksdoipdctstpqtsa` |
| 业务 schema | `sodapeak` |
| 内部权限函数 schema | `sodapeak_private` |
| 公开素材 bucket | `sodapeak-public` |
| 私有草稿 bucket | `sodapeak-private` |
| 初始内容 | 11 个页面、39 个内容分组、31 张素材；视频另存 HLS 分片 |

| 页面 | 路径 |
| --- | --- |
| 首页 | `/` |
| 成分 | `/ingredients` |
| 功效 | `/benefits` |
| 评价 | `/reviews` |
| 联系方式 | `/contact` |
| 服务条款 | `/terms` |
| 隐私政策 | `/privacy` |
| Cookie 政策 | `/cookie` |
| 免责声明 | `/disclaimer` |
| 编辑团队 | `/about/editorial-research-team` |
| 视频推广落地页 | `/spk-pv-bk-vsl1-l9-cl1` |

## 管理员配置

新增管理员时，先在该 Supabase 项目的 Auth 中创建或邀请账户，再在受信任的本地环境运行：

```sh
npm run admin:grant -- admin@example.com
```

也支持传入现有 Auth 用户 UUID。该脚本仅授予 `sodapeak.admin_members` 成员权限。后台使用真实 Supabase 登录，每次受保护请求核对当前成员资格；普通共享项目用户无法成为本网站管理员。配置更多管理员也使用同一命令，成员管理权限保留给项目维护者。

撤销权限：在 Supabase SQL Editor 执行 `update sodapeak.admin_members set enabled = false where user_id = '<目标 UUID>';`。已有会话的下一次读写也受 RLS 限制。

管理员可编辑所有页面的文字与 SEO 信息、共享套餐/评价/FAQ、购买链接和支持邮箱，上传和选择图片、修改替代文本、预览草稿、确认发布及查看记录。页面管理提供桌面/手机可视化编辑。公开网站仅展示已发布快照。

## 日常内容维护

1. 登录后台，进入“页面管理”或对应内容分组。
2. 修改文字、SEO 或图片选择，点击“保存草稿”。共享字段会影响所有引用它的页面。
3. 打开“预览草稿”，核对桌面与手机效果。预览需要有效管理员会话。
4. 点击“发布网站”并确认，所有已保存草稿形成同一个新版本。
5. 在“发布与记录”查看发布时间与近期操作。多人同时发布发生版本冲突时，刷新并重新核对。

图片先在“素材库”上传，再到“页面图片”分组选择替换；图片说明在素材库维护。已公开素材保留用于历史版本，不支持直接删除。历史记录当前只供查看，恢复历史内容需要维护者核对后重新发布。

## 数据与发布

迁移位于 `supabase/migrations/`，只操作本应用 schema、两个专用 bucket 及相关策略；暴露 schema 的迁移保留原有 Data API schema。当前共享项目已应用前三份 SQL，并通过 Storage API 应用了第四份文件中的专用 bucket 格式设置。不要向此共享项目执行数据库 reset 或批量 db push。

`npm run seed` 仅供新环境首次导入，已有发布内容时会拒绝执行。服务角色密钥仅用于本地初始化和授予权限，网站运行、上传和发布均使用当前管理员身份及 RLS，Vercel 不需要该密钥。

新图片先进入私有 bucket；被草稿引用的图片在发布时复制到公开 bucket。未使用的私有图片不会进入公开快照，已公开图片禁止通过后台删除。发布使用数据库事务和版本检查，保留历史版本及操作记录。

已按要求将所有对外 HTTP(S) 跳转（包含购买按钮与原参考资料链接）统一替换为 `https://trk0y7c.com/c?p=3696&o=8182&cr=13531&s2=hh`，同时更新初始数据、草稿和已发布版本。站内导航、图片与邮件链接保持各自用途。购买目标仍可在后台修改。本站不处理订单、支付或客户账户。参考页面含保健品宣传，未额外验证这些宣传。

## 检查与部署

```sh
npm run typecheck
npm test
npm run build
npm run test:production
npm run test:e2e
```

浏览器测试涵盖全部页面的桌面/手机布局、FAQ、404、草稿发布、图片与权限隔离。配置本地服务角色密钥时会创建并清理本任务的独立测试账户；不要对已有运营内容的环境随意运行会修改草稿的集成测试。

首次交付验收：本地 28 项浏览器/真实 Supabase 测试与 4 项安全单元测试全部通过，类型检查和生产构建通过，运行依赖漏洞扫描为 0。GitHub CI 已通过；CI 不配置共享项目密钥，因此仅运行公开页面验收，跳过真实权限集成测试。完整证据见 [验收记录](docs/verification.md)。

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发 |
| `npm run build` / `npm start` | 构建并运行生产模式 |
| `npm run typecheck` | 类型检查 |
| `npm test` | HTML 与链接安全测试 |
| `npm run test:e2e` | Chrome 浏览器验收 |
| `npm run test:production` | 启动构建产物，在禁止原生 require(ESM) 的环境下检查全部公开页面、登录页与 404；可用 `SMOKE_BASE_URL` 检查远程站点 |
| `npm run seed` | 仅新环境首次导入 |
| `npm run admin:grant -- <邮箱或 UUID>` | 授予已存在账户项目管理员权限 |
| `npm run capture` | 重新抓取参考站；会覆盖初始模板，需先检查差异，不会自动写入线上数据 |

浏览器测试需要 Chrome；CI 固定使用 Ubuntu 24.04。`capture` 额外需要 agent-browser CLI。

GitHub 分支为 `codex/sodapeak-site`，已连接 Vercel 自动部署。代码更改提交并推送后，在 GitHub Actions 和 Vercel 项目中确认检查与部署状态；后台内容更新使用“发布网站”，无需推送 Git。独立验收部署可运行：

```sh
vercel deploy --environment preview --scope awsless-projects --yes --no-wait
```

Vercel 环境变量已配置。修改 `NEXT_PUBLIC_` 参数后需要重新构建。不要从该仓库向共享 Supabase 执行 reset 或全量配置推送。详细步骤、迁移历史与回退方式见 [部署说明](docs/deployment.md)。

## 文件导航与排查

| 位置 | 内容 |
| --- | --- |
| `src/app/` | 公开路由、后台、预览、Auth 回调与管理员 API |
| `src/components/admin/` | Refine 管理工作台 |
| `src/lib/` | Supabase 客户端、鉴权、渲染与 HTML 清洗 |
| `src/data/initial-site.json` | 初始页面模板与内容 |
| `public/` | 参考站图片、字体与样式 |
| `supabase/migrations/` | 本应用的四个独立迁移 |
| `scripts/` | 初始化、管理员授权与参考站抓取 |
| `tests/` | 安全测试和浏览器集成验收 |

| 现象 | 检查方式 |
| --- | --- |
| 能登录但提示无管理员权限 | 检查 `admin_members` 是否存在该 Auth 用户且 `enabled=true` |
| 保存后网站没有变化 | 先查看草稿预览，再确认发布；保存不会直接更新公开内容 |
| 数据读取失败或 schema 不存在 | 核对项目配置、`sodapeak` 的 Data API 暴露和迁移应用状态 |
| 图片上传失败 | 检查文件为有效 PNG/JPG/WebP/GIF、大小不超过 10 MB，以及成员权限 |
| 重置邮件链接不可用 | 追加本应用 `/auth/callback` 到 Auth 允许地址，保留其他应用配置 |
| 本机 Vercel API 超时 | 让终端继承 Windows 已配置的系统代理，具体见部署说明 |

参考站与本地截图见 [视觉记录](docs/visual/)，后台预览见 [工作台截图](docs/visual/admin-overview.png)；截图包含验收期间随后已清理的测试数据。完整需求见 [规格文档](docs/sodapeak-replica-spec.md)。

## 手机适配与视频落地页

搜索收录开通、DNS 验证和站点地图提交步骤见 [搜索收录设置](docs/search-console.md)。页面标题与描述在后台页面管理中维护；公开页面包含 canonical、独立分享元数据与 WebSite/WebPage 结构化数据，站点地图同时列出图片和视频资源。

本轮使用 MIT 开源 `coreyhaines31/marketingskills` 的 `seo-audit` skill 审查。审计范围、实测指标、修复和未测项目见 [SEO 审计报告](docs/seo/2026-12-13-audit.md)。`npm run seo:audit` 使用真实浏览器抓取 sitemap 中的公开页面、检查渲染后的 JSON-LD、链接、重定向和返回行为；可通过 `SEO_BASE_URL`、`SEO_REPORT`、`SEO_PROXY` 配置，默认匿名访问正式站并写入被 Git 忽略的 `.env.seo-audit.json`。不点击购买链接。

字体保持原字形与字重，仅压缩为 WOFF2，使用内容哈希文件名和长期缓存。需要重新生成时先安装开发工具 `fonttools[woff]`，再运行 `python scripts/optimize-fonts.py`；日常开发、构建和部署无需 Python。原字体和 OFL 许可保留在 `public/fonts/`。

全站联系邮箱为 `contact@customercs.com`。手机端提供折叠导航、44px 以上的主要触摸目标、可换行按钮与邮箱、单列套餐及更易阅读的文字；支持横屏、键盘操作及减少动态效果。

视频页：[打开落地页](https://sodapeak.xyz/spk-pv-bk-vsl1-l9-cl1)。页面新增 44 个共享字段和 11 张素材，可在后台的「页面管理」或「视频推广落地页」编辑。4 个购买按钮均使用共享返佣地址，首次打开即可查看购买区。

新增 1002 个资源对象保存在 `sodapeak-public/site/vsl/20261209/`：989 个视频分片、完整播放清单、11 张图片及 1 个字体。视频约 65 分 56 秒，浏览器按需加载分片；Safari 使用原生 HLS，其他支持的浏览器按需加载 hls.js。页面不加载原站播放器、支付页面或追踪脚本。

本次更新已通过类型检查、生产构建、5 项安全测试、11 个公开路由的生产冒烟检查，以及公开页面回归、手机导航、视频播放与末尾跳转、后台页面预览和视频字段读取检查。视频页浏览器测试同时验证所有远程资源请求均来自本站 Storage，4 个外部购买链接均为指定返佣地址。

`scripts/import-vsl-assets.mjs` 使用本地服务密钥导入资源，可通过 `ASSET_PROXY` 指定下载代理；`.vsl-cache/` 保存可恢复的导入进度，不提交 Git。`scripts/publish-vsl-page.mjs` 默认仅生成初始数据，明确传入 `--publish` 才发布新页面；已有线上页面时拒绝覆盖。导入资源的公开 URL 清单在 `src/data/vsl-assets.json`。
