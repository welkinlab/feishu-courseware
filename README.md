# feishu-courseware

[![Next.js 16](https://img.shields.io/badge/Next.js-16-18181b?style=flat&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Prisma + SQLite](https://img.shields.io/badge/Prisma-SQLite-2D3748?style=flat&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![MIT License](https://img.shields.io/badge/License-MIT-18181b?style=flat)](./LICENSE)
[![X @yucheng_ai](https://img.shields.io/badge/X-@yucheng__ai-18181b?style=flat&logo=x&logoColor=white)](https://x.com/yucheng_ai)

> **把飞书知识库直接变成你的自有品牌会员课件站**：在飞书里照常写文档、保存即上线，0 导出 Markdown、0 转存图床；自带前 3 篇试看、手机号白名单 OTP 登录（非白名单不扣短信费）、限 3 台设备并发防共享、低干扰阅读水印与单文件 SQLite 极简自托管。

> **30 秒零配置本地体验**：项目内置本地示例课程列表兜底与 `DEMO_OTP=true` 演示验证码模式，无需申请飞书应用或配置阿里云短信即可完整体验阅读端、试看门禁与管理后台。复制 `.env.example` 为 `.env.local`（开启 `DEMO_OTP=true`）后执行 `pnpm install && pnpm db:push && pnpm db:seed && pnpm db:demo && pnpm dev` 即可在 `http://127.0.0.1:3001` 预览。

## 界面预览

![Lumno 极简阅读端](docs/screenshots/reader-lumno.png)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/otp-unlock.png" alt="试看门禁与 6 格验证码登录" />
      <br />
      <sub><b>试看门禁与 6 格验证码登录</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/admin-panel.png" alt="管理后台：动态站名、逐篇权限与白名单" />
      <br />
      <sub><b>管理后台：动态站名、逐篇权限与白名单</b></sub>
    </td>
  </tr>
</table>

## 核心特性

### 会员阅读端 (`/`)
- **实时同步飞书知识库**：递归拉取指定飞书 Wiki 空间/子节点下的 `docx` 文档，自动批量获取文档真实标题并缓存。
- **沉浸式文档阅读**：使用飞书云文档组件 SDK（本地化 vendored）只读渲染，按 `DOCUMENT_HEIGHT` 撑满全高、关闭内部滚动，实现外层统一滚动与顶部阅读进度条、回到顶部悬浮按钮。
- **目录与章节导航**：左侧课程目录支持实时搜索过滤、当前课程自动滚入视野；桌面端（`>= 1280px`）右侧提供紧凑章节目录（TOC）与平滑锚点跳转；移动端提供抽屉式目录切换。
- **分级访问与水印**：默认前 3 篇公开，其余课程需白名单手机号验证码登录（页面内 6 格验证码弹窗）；已登录读者正文自动叠加低干扰平铺手机号水印。

### 管理后台 (`/admin`)
- **站点设置**：管理员可在后台自定义**站点名称**与**副标题**，保存后实时更新全站浏览器标题、导航品牌、徽标首字与登录弹窗。
- **文章公开控制**：逐篇切换任意课程的「公开 / 仅会员」状态，覆盖默认前 3 篇规则并立即生效。
- **手机号白名单 (`/admin/whitelist`)**：查看、添加、停用与重新启用读者手机号；停用时在同一数据库事务中吊销该用户的全部活跃会话。

## 技术栈

- **框架**：Next.js 16 (App Router) / React 19 / TypeScript
- **样式与组件**：Tailwind CSS v4 / shadcn/ui (Radix UI) / lucide-react
- **数据层**：Prisma 6 + SQLite
- **外部集成**：飞书开放平台（Wiki / Drive / 云文档组件 SDK 1.0.13）、阿里云短信服务（`@alicloud/dysmsapi20170525`）
- **测试与质量**：Vitest 5 + Testing Library + jsdom / ESLint 9 / ego-browser E2E

## 目录结构

```text
.
├── src/
│   ├── app/                        # 纯路由层：页面、布局与 API Route
│   │   ├── admin/                  # 管理后台 (/admin, /admin/whitelist)
│   │   ├── api/feishu/config/      # 飞书组件服务端签名接口
│   │   ├── globals.css
│   │   ├── layout.tsx              # 动态站点标题与全局 Provider
│   │   └── page.tsx                # 会员端阅读页
│   ├── actions/                    # Server Actions 统一收口
│   │   ├── auth.ts                 # OTP 请求、验证与退出登录
│   │   └── admin.ts                # 站点设置、文章可见性与白名单管理
│   ├── components/
│   │   ├── admin/                  # 后台导航、站点设置、可见性与白名单表单
│   │   ├── auth/                   # 登录弹窗（按需加载）与退出按钮
│   │   ├── reader/                 # 阅读器、侧栏目录、章节导航、水印与进度条
│   │   └── ui/                     # shadcn/ui 基础组件
│   └── lib/
│       ├── auth/                   # OTP、限流、会话、手机号、代理 IP、短信与跳转校验
│       ├── content/                # 知识库同步、可见性、站点设置与本地示例兜底
│       ├── db/                     # Prisma Client 单例、数据模型与用户查询
│       ├── feishu/                 # 飞书 SDK 路径与服务端 Token/Ticket/签名
│       ├── site.ts                 # 站点默认配置、徽标工具与固定站点源校验
│       └── utils.ts
├── prisma/schema.prisma            # SQLite 数据模型
├── public/vendor/                  # 本地化飞书云文档组件 SDK
├── scripts/                        # 管理员/演示用户初始化脚本与 E2E 执行器
└── test/                           # 单元测试、集成测试、测试桩 (stubs/) 与浏览器 E2E
```

## 快速开始

### 1. 安装依赖

```bash
pnpm install
```

> `postinstall` 阶段会自动执行 `prisma generate`。

### 2. 配置环境变量

```bash
cp .env.example .env.local
```

编辑 `.env.local` 并填写关键配置：

```dotenv
# 飞书自建应用凭证（仅服务端使用）
FEISHU_APP_ID=cli_xxx
FEISHU_APP_SECRET=xxx

# 飞书知识库同步配置
FEISHU_WIKI_SPACE_ID=
FEISHU_WIKI_ROOT_NODE_TOKEN=
FEISHU_DOC_HOST=your-tenant.feishu.cn
FEISHU_ARTICLES_TTL_MS=300000

# 初始化演示账号与 OTP 配置
ADMIN_PHONE=13800138000
DEMO_READER_PHONE=13900139000
DEMO_OTP=true                     # 仅本地开发演示可开启，生产环境必须设为 false
OTP_PEPPER=replace-with-random-secret

# 阿里云短信（DEMO_OTP=false 或生产环境必填）
ALIBABA_CLOUD_ACCESS_KEY_ID=
ALIBABA_CLOUD_ACCESS_KEY_SECRET=
ALIBABA_CLOUD_SMS_SIGN_NAME=
ALIBABA_CLOUD_SMS_TEMPLATE_CODE=

# 数据库与站点源安全配置
DATABASE_URL="file:../data/courseware.sqlite"
SITE_ORIGIN=http://localhost:3001
TRUST_PROXY=false
# TRUST_PROXY_HEADER=x-real-ip    # 仅当代理强制覆盖 X-Real-IP 时开启
# MAX_SESSIONS_PER_USER=3         # 单用户最大并发登录设备数（默认 3）
```

### 3. 飞书应用权限准备

在飞书开放平台创建企业自建应用并完成以下配置：

1. 开通应用权限：`drive:drive` 与 `wiki:wiki:readonly`（或 `wiki:node:retrieve`）；
2. 发布应用版本使权限生效；
3. 将该应用添加为目标知识空间成员（至少具备阅读权限）。

### 4. 初始化数据库并启动

```bash
pnpm db:push
pnpm db:seed   # 初始化管理员（读取 ADMIN_PHONE）
pnpm db:demo   # 可选：初始化演示读者（读取 DEMO_READER_PHONE）
pnpm dev
```

默认访问地址：

- 会员端阅读页：`http://127.0.0.1:3001/`
- 管理后台：`http://127.0.0.1:3001/admin`

> 开发环境在 `.env.local` 中设置 `DEMO_OTP=true` 时，登录弹窗会直接展示演示验证码并支持一键填入；生产环境会强制忽略该开关并走阿里云短信发送。

## 阿里云短信配置

- 推荐使用仅授予 `dysms:SendSms` 最小权限的 RAM 子账号 AccessKey。
- 短信签名与模板需审核通过，模板变量名固定为 `code`（例如：`您的验证码为 ${code}，5 分钟内有效。`）。
- 请求连接与读取超时均为 5 秒；发送失败时向前端返回通用错误，不降级或暴露验证码。
- 非白名单手机号在真实发送模式下不会创建验证码 challenge，也不会触发短信发送扣费。

## 安全设计与生产检查清单

### 内置安全机制
- **认证与会话**：服务端随机 32 字节 Token 仅存 SHA-256 哈希，Cookie 启用 `HttpOnly`、`SameSite=Lax` 与生产 `Secure`；支持单账号最大并发会话数控制（默认 3 台设备，超限自动淘汰最早会话）；停用用户同事务清除全部会话。
- **OTP 防爆破**：使用 `crypto.randomInt` 生成 6 位验证码并结合独立 `OTP_PEPPER` 哈希入库；校验采用 `timingSafeEqual`，并在比对前以原子条件更新占用尝试次数，防止并发 TOCTOU 绕过 5 次上限。
- **原子限流**：基于 SQLite 单条 `INSERT ... ON CONFLICT ... RETURNING` 实现无竞态限流，覆盖 OTP 发送、OTP 校验与 `/api/feishu/config` 签名接口（IP 与用户双维度）。
- **反向代理与来源校验**：默认不信任代理头；开启 `TRUST_PROXY=true` 时默认仅取 `X-Forwarded-For` 最后一跳，防客户端伪造；签名接口严格校验 `SITE_ORIGIN`、页面路径与文章访问权限，且响应禁用缓存（`Cache-Control: no-store`）。
- **安全响应头**：`next.config.ts` 统一配置 CSP、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy`、`Permissions-Policy` 与生产 `HSTS`。

### 生产部署前必检项
- [ ] 使用 `pnpm build && pnpm start` 启动，并通过 HTTPS 对外提供服务；
- [ ] 关闭演示模式：`DEMO_OTP=false`，并配置真实的阿里云短信凭据；
- [ ] 设置高强度随机 `OTP_PEPPER`（生产环境禁止默认值）；
- [ ] 显式设置 `SITE_ORIGIN=https://你的正式域名`；
- [ ] 仅在受信反向代理后设置 `TRUST_PROXY=true`；
- [ ] 妥善保管 `.env.local` 与 `data/courseware.sqlite`，并定期备份 SQLite 数据库；
- [ ] 定期在 CI 或本地指定官方源运行 `pnpm audit --registry=https://registry.npmjs.org` 排查依赖漏洞。

## 已知限制（飞书组件特性）

飞书云文档组件以跨域 `iframe` 挂载，宿主页面无法直接操作其内部 DOM：

- 水印采用宿主覆盖层实现，无法彻底阻止 `iframe` 内文本复制或截屏；
- 图片、画板等块级元素圆角和代码块复制按钮由飞书组件内部控制；
- 应用身份访问受飞书 100 次/分钟频率限制，高并发场景需评估官方多应用池方案；
- 飞书组件 JSAPI 签名绑定页面 URL 而非单篇文档：真实文档地址仅在鉴权后由服务端下发，但请勿将私有文档链接泄露至公开渠道。

## 测试与常用命令

```bash
pnpm dev             # 启动本地开发服务器 (127.0.0.1:3001)
pnpm build           # 生产构建
pnpm start           # 启动生产服务
pnpm typecheck       # TypeScript 类型检查
pnpm lint            # ESLint 检查
pnpm test            # 运行单元与集成测试 (Vitest)
pnpm test:coverage   # 运行测试并校验覆盖率门禁 (语句≥85% / 分支≥75% / 函数≥85% / 行≥88%)
pnpm e2e             # 运行浏览器级 E2E 测试 (基于 ego-browser)
pnpm db:push         # 同步 Prisma schema 至 SQLite
pnpm db:studio       # 打开 Prisma Studio 查看数据
pnpm db:seed         # 初始化管理员账号
pnpm db:demo         # 初始化演示读者账号
```

## License

MIT
