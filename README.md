# SodaPeak 网站与管理后台

Next.js 网站，复刻参考站的 10 个公开页面；Refine 管理内容，Supabase 提供数据库、登录和图片存储。

## 本地运行

需要 Node.js 22.18+、npm 和 Chrome（浏览器验收）。

```sh
npm ci
cp .env.example .env.local
npm run dev
```

打开 `http://localhost:3000`，后台入口 `http://localhost:3000/admin`。

本机 `.env.local` 已连接用户指定的「通用项目」，其中密钥不会提交。`SUPABASE_CONTENT_ENABLED=true` 时公开页面读取已发布快照；设为 `false` 可浏览随代码保存的初始版本。

## 已接入资源

| 资源 | 配置 |
| --- | --- |
| Supabase 项目 | 通用项目 / `dnxsksdoipdctstpqtsa` |
| 业务 schema | `sodapeak` |
| 内部权限函数 schema | `sodapeak_private` |
| 公开素材 bucket | `sodapeak-public` |
| 私有草稿 bucket | `sodapeak-private` |
| 初始内容 | 10 个页面、38 个内容分组、20 张素材 |

公开页面：`/`、`/ingredients`、`/benefits`、`/reviews`、`/contact`、`/terms`、`/privacy`、`/cookie`、`/disclaimer`、`/about/editorial-research-team`。

## 管理员配置

按用户要求，正式管理员邮箱暂未指定；没有默认账号密码。先在该 Supabase 项目的 Auth 中创建或邀请账户，再在受信任的本地环境运行：

```sh
npm run admin:grant -- admin@example.com
```

也支持传入现有 Auth 用户 UUID。该脚本仅授予 `sodapeak.admin_members` 成员权限。后台使用真实 Supabase 登录，每次受保护请求核对当前成员资格；普通共享项目用户无法成为本网站管理员。配置更多管理员也使用同一命令，成员管理权限保留给项目维护者。

撤销权限：在 Supabase SQL Editor 执行 `update sodapeak.admin_members set enabled = false where user_id = '<目标 UUID>';`。已有会话的下一次读写也受 RLS 限制。

管理员可编辑所有页面的文字与 SEO 信息、共享套餐/评价/FAQ、购买链接和支持邮箱，上传和选择图片、修改替代文本、预览草稿、确认发布及查看记录。页面管理提供桌面/手机可视化编辑。公开网站仅展示已发布快照。

## 数据与发布

迁移位于 `supabase/migrations/`，只操作本应用 schema、两个专用 bucket 及相关策略；暴露 schema 的迁移保留原有 Data API schema。当前共享项目已应用这三份 SQL。不要向此共享项目执行数据库 reset 或批量 db push。

`npm run seed` 仅供新环境首次导入，已有发布内容时会拒绝执行。服务角色密钥仅用于本地初始化和授予权限，网站运行、上传和发布均使用当前管理员身份及 RLS，Vercel 不需要该密钥。

新图片先进入私有 bucket；被草稿引用的图片在发布时复制到公开 bucket。未使用的私有图片不会进入公开快照，已公开图片禁止通过后台删除。发布使用数据库事务和版本检查，保留历史版本及操作记录。

购买按钮保留参考站的外部目标，后台可以修改；本站不处理订单、支付或客户账户。参考页面含保健品宣传及第三方引用，交付保留其内容，未额外验证这些宣传。

## 检查与部署

```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
```

浏览器测试涵盖全部页面的桌面/手机布局、FAQ、404、草稿发布、图片与权限隔离。配置本地服务角色密钥时会创建并清理本任务的独立测试账户；不要对已有运营内容的环境随意运行会修改草稿的集成测试。

部署步骤及环境变量见 [部署说明](docs/deployment.md)。参考站与本地截图保存在 `docs/visual/`，需求规格见 [规格文档](docs/sodapeak-replica-spec.md)。
