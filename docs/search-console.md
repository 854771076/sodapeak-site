# 搜索收录设置

网站已经为 11 个公开页面提供独立标题和描述、canonical、Open Graph、WebSite/WebPage JSON-LD、图片及视频站点地图。视频页有页脚内部入口。后台、预览、API 和登录回调不应出现在搜索结果中。

## Google Search Console

1. 使用自己的 Google 账号打开 https://search.google.com/search-console/welcome 。
2. 点击「添加资源」，选择左侧「网域」，填写 `sodapeak.xyz`，不要加协议或路径。
3. 复制 Google 提供的 TXT 值，通常以 `google-site-verification=` 开头。
4. 到域名的 DNS 管理后台增加一条记录：类型 `TXT`、主机名 `@`（部分服务商留空）、值填 Google 给出的完整内容、TTL 自动。保留现有 A、CNAME、MX 等记录。
5. 回到 Search Console 点击「验证」。如果未通过，等记录生效后重试；验证成功后也保留 TXT。
6. 在「站点地图」提交 `https://sodapeak.xyz/sitemap.xml`。
7. 在顶部「网址检查」依次检查首页和视频页：`https://sodapeak.xyz/`、`https://sodapeak.xyz/spk-pv-bk-vsl1-l9-cl1`。先「测试实际网址」，确认可以抓取后点击「请求编入索引」。
8. 后续在「网页编制索引」查看原因，在「效果」查看展示和点击。提交请求不会保证收录或排名；不要反复提交同一个网址。

如果你没有 DNS 管理权限，可以改选「网址前缀」资源，输入 `https://sodapeak.xyz/`，展开「HTML 标记」，将 `content` 的值配置为 Vercel Production 环境变量 `GOOGLE_SITE_VERIFICATION`，重新部署后验证。仅填验证码，不粘贴整个 meta 标签。网域 TXT 验证不需要改环境变量。

## Bing

使用自己的账号打开 https://www.bing.com/webmasters/ 。Google 验证成功后可以使用导入 Search Console 资源的方式添加站点，或按 Bing 的验证步骤添加。提交相同的 sitemap。HTML 标记验证可以使用 Production 环境变量 `BING_SITE_VERIFICATION`，配置后重新部署。

## 管理与维护

页面标题和描述在后台「页面管理」编辑并发布；修改后 sitemap 自动读取公开快照，不需要改代码。`scripts/update-seo.mjs` 是本次初始元数据整理脚本，默认仅更新本地初始数据，`--publish` 会发布元数据，不应在已经手工优化内容的站点反复运行。它会保留独立修改过的草稿元数据，但会用配置文件更新公开页面的标题和描述。

本次没有配置虚构评价、评分或疗效结构化数据。后续应继续维护真实、可验证且有自己价值的内容，避免复制内容成为长期的收录限制。

## www 域名解析

2026-12-13 审计时，公开 DNS 查询显示 `www.sodapeak.xyz` 不存在；主域名正常。Vercel 中已经设置 `www` 向主域名返回 308，需在当前 DNS 服务商 GoDaddy 处补一条 `CNAME`：主机名 `www`，值 `b78999092c6a1c37.vercel-dns-017.com`，TTL 默认。该值来自本项目 Vercel Domain Configuration API 的推荐记录。不要更换 nameserver 或删除主域名的 A 记录、邮箱 MX/TXT。解析生效后再检查 `https://www.sodapeak.xyz/` 是否直接跳转到 `https://sodapeak.xyz/`。

参考：Google Search Essentials 技术要求 https://developers.google.com/search/docs/essentials/technical ；站点验证 https://support.google.com/webmasters/answer/9008080 ；站点地图 https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap 。
