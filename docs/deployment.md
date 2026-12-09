# 部署与维护

## 交付状态

截至 2026-12-09，应用已实现并接入「通用项目」。项目管理员已创建，账密单独交付。GitHub 公开仓库已创建并推送，GitHub CI 已通过。Vercel 网站部署与独立 Preview 经 CLI inspect 确认均为 Ready。

- 网站：https://sodapeak-site.vercel.app
- 后台：https://sodapeak-site.vercel.app/admin
- 验收 Preview：https://sodapeak-site-jnzte2ly8-awsless-projects.vercel.app
- 规格 Issue：https://github.com/854771076/sodapeak-site/issues/1

Preview 保留 Vercel 默认访问保护。已绑定正式域名 sodapeak.xyz。首次交付仅检查了构建状态；后续线上错误排查增加了实际 HTTP 页面验收，构建 Ready 不再单独作为页面可用的依据。

## GitHub

公开仓库：https://github.com/854771076/sodapeak-site ，分支 `codex/sodapeak-site`。规格已发布为 Issue #1，标签 `ready-for-agent`。代码不包含 `.env.local`、服务密钥、测试 trace 或浏览器会话。仓库包含锁文件及 CI，CI 运行类型检查、HTML 安全测试、构建及公开页面浏览器测试，运行环境固定为 Ubuntu 24.04。

GitHub Actions 中没有配置共享 Supabase 服务密钥；权限集成测试只在维护者本地执行。若后续配置 CI 集成测试，应使用独立测试项目。

## Vercel

已创建项目 `awsless-projects/sodapeak-site`，连接 GitHub 仓库并配置下表中的六个 Supabase 参数用于 Preview 和 Production，未配置服务角色密钥。框架为 Next.js，安装命令 `npm ci`，构建命令 `npm run build`。

`package.json` 将 Node.js 主版本固定为 `24.x`，与 CI 保持一致。HTML 清洗库通过 Next.js 打包，避免外部 CommonJS 模块在函数运行环境中原生 require ESM 依赖。CI 在构建后执行 `npm run test:production`，通过实际启动产物检测该兼容性。

当前 CLI 会将新项目首次部署自动分配到 Production；后续验收部署显式使用 `--environment preview`。正式站点地址配置为 https://sodapeak.xyz，域名 DNS 配置见 README。

需要配置的环境变量：

| 变量 | 值 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 通用项目的 API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 项目的 publishable key |
| `NEXT_PUBLIC_SUPABASE_SCHEMA` | `sodapeak` |
| `NEXT_PUBLIC_STORAGE_PUBLIC_BUCKET` | `sodapeak-public` |
| `NEXT_PUBLIC_STORAGE_PRIVATE_BUCKET` | `sodapeak-private` |
| `SUPABASE_CONTENT_ENABLED` | `true` |
| `NEXT_PUBLIC_SITE_URL` | Production 已设置 `https://sodapeak.xyz`；Preview 省略，使用 Vercel 分配的部署 URL |

不要向 Vercel 添加 `SUPABASE_SERVICE_ROLE_KEY`。该应用运行不需要它。更改 `NEXT_PUBLIC_` 配置后重新构建。

在共享 Supabase Auth 的 URL Configuration 中追加本应用 `/auth/callback` 的允许地址；保留其他应用地址与原 Site URL。密码登录不依赖邮件回调，邀请和重置邮件需正确配置回调。应在 Auth 模板中使用 token_hash 回调，或使用本应用支持的 PKCE code 回调。后台重置密码入口为 `/admin/update-password`。

## 迁移记录

已执行：

1. `20261209085731_sodapeak_initial.sql`：专用 schema、表、RLS、发布函数、Storage buckets 与隔离策略。
2. `20261209090635_expose_sodapeak_schema.sql`：追加 Data API 的 schema，保留原列表。
3. `20261209093058_published_media_boundary.sql`：公开快照排除私有素材元数据。

这些 SQL 通过受认证的远程 query 执行，尚未登记共享项目的 CLI migration history。不要通过本仓库的迁移列表覆盖共享项目历史。如团队要求登记，先核对远程历史，再仅标记上述三个版本，保留其他应用记录。

向全新项目应用时按文件顺序运行 SQL；若该项目尚无显式 `pgrst.db_schemas` 配置，第二份迁移会主动停止，此时应从 Data API 设置读取原列表并追加 `sodapeak`，不要猜测或覆盖原配置。检查其原有 Storage 策略不会扩大这两个 bucket 的权限。完成后填写 `.env.local`，运行 `npm run seed`，再将内容开关设为 `true`。

## 回退与管理

代码部署可以回退到前一 Vercel 部署。数据快照在 `sodapeak.releases` 保存，生产回退应由维护者核对历史内容后通过新版本重新发布。后台当前仅展示历史记录，不提供一键恢复。

停用应用时先撤销其管理员成员资格并移除部署。若确需移除数据，单独备份 `sodapeak`、`sodapeak_private` 与两个专用 bucket；仅删除这两个 bucket 及本应用策略，然后移除本应用 schema，并从现有 Data API 列表中移除 `sodapeak`。不要重置共享数据库、删除共享 Auth 用户或替换其他 schema 的 API 配置。

本机直连 Vercel API 会超时；已确认使用 Windows 系统配置的 HTTP 代理可访问。终端执行 Vercel CLI 时应继承该代理。无需重新创建 Supabase 资源或重复导入。

## 视频资源与格式

新增 `20261209150035_vsl_storage_formats.sql`，仅向 `sodapeak-public` 的允许格式追加 `video/mp2t`、`application/vnd.apple.mpegurl`、`font/woff2`。线上通过 Storage API 应用了同一设置；未对共享项目执行 db push，未更改 10 MB 单文件限制、公开状态或 RLS。

视频完整内容以 989 个短分片保存，每个对象低于单文件限制，资源导入位置及操作见 README。视频页及其 44 个共享字段、11 张素材已进入草稿和公开快照 v17，原有内容保留。
