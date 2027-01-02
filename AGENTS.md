## 项目概述
「纸片人男友」（paper-boyfriend）AI 虚拟男友 Web 应用：首页选择角色 → 登录/注册（BetterAuth 邮箱密码 + Cloudflare Turnstile 人机验证，可选）→ 进入聊天（火山方舟 LLM 对话，带角色人设与用户记忆）→ 可让角色生成生活照（Seedream 图生图，以头像基准图锚定人物一致性）→ 消息与记忆按登录用户隔离存入 Neon Postgres。无需强注册，未登录可浏览，聊天需登录。

## 技术栈
- Next.js 14.2（App Router、SSR + API Routes）、React 18、TypeScript 5.5、Tailwind CSS 3
- 包管理器：pnpm（强制）；锁文件 pnpm-lock.yaml
- 数据库：Neon Postgres（`@neondatabase/serverless` Pool 用于业务数据；`pg` Pool 用于 BetterAuth）
- 认证：BetterAuth（`better-auth@1.7+`，邮箱密码登录，`captcha` 插件接 Cloudflare Turnstile；服务端 `src/lib/auth.ts` / 客户端 `src/lib/auth-client.ts`）
- 人机验证：`@marsidev/react-turnstile`（前端渲染，token 经 `x-captcha-response` header 提交）
- 外部 AI：火山方舟 Ark（LLM chat/completions、Seedream 图像、TTS）

## 目录结构
- `src/app/`：页面（`/` 角色选择、`/login` 登录注册、`/character/[id]` 详情、`/chat` 聊天）与 API（`api/auth/[...all]`、`api/chat`、`api/image`、`api/messages`）
- `src/components/`：Avatar、VoiceBubble 等 UI 组件
- `src/lib/`：`characters.ts` 角色配置（人设/口吻/场景）、`ark.ts` 方舟服务层、`db.ts` Neon 数据层、`auth.ts` BetterAuth 服务端、`auth-client.ts` BetterAuth 客户端
- `public/avatars/` 角色头像基准图；`public/generated/` 生成的图片（git 忽略）
- `better-auth_migrations/`：BetterAuth 建表 SQL（user/session/account/verification，Neon 需执行）
- `scripts/`：预览 build/run 脚本；`.cozeproj/scripts/`：部署 build/run 脚本

## 关键入口 / 核心模块
- API：`POST /api/chat`（characterId + messages[] + userMemory → LLM 回复）、`POST /api/image`（characterId → 图片 URL，落盘 public/generated）、`GET/POST /api/messages`（鉴权后按登录用户读写消息与记忆，kind=message|memory）、`GET/POST /api/auth/[...all]`（BetterAuth handler，登录注册/会话）
- 鉴权：`/api/messages` 通过 `auth.api.getSession(req.headers)` 拿 userId，未登录返回 401；聊天页 `/chat` 未登录跳转 `/login?redirect=...`
- 聊天页 `/chat` 通过 URL query `character` 定位角色

## 运行与预览
- 预览型（web）：`.coze` 的 `[dev]` 指向 `scripts/build.sh` / `scripts/run.sh`（run 从 `.preview` 读 `expose_port=5000`，绑定 0.0.0.0，Next dev 启动）
- 部署：`.coze [deploy]` 指向 `.cozeproj/scripts/deploy_build.sh` / `deploy_run.sh`（next build / next start --port 5000），profile=service/web
- 本地开发：`pnpm install && pnpm exec next dev --hostname 0.0.0.0 --port 5000`

## 环境变量（外部服务必需，缺则对应功能不可用）
- `DATABASE_URL`：Neon Postgres 连接串（键；业务表 messages/memories + BetterAuth 表 user/session/account/verification；缺失时登录/消息接口 ECONNREFUSED 500）
- `BETTER_AUTH_SECRET`：BetterAuth 会话签名密钥（`openssl rand -base64 32` 生成；缺失时会话/登录接口报错）
- `BETTER_AUTH_URL`：应用对外可访问地址（BetterAuth baseURL 与 trustedOrigins 依赖；部署后填正式域名，本地预览填平台预览地址；留空登录请求会被 CSRF 校验拒绝）
- `ARK_API_KEY`：火山方舟 API Key（LLM 与图像共用；TTS 需单独的 Agent Plan Key `ARK_TTS_API_KEY`）
- `ARK_LLM_MODEL` / `ARK_IMAGE_MODEL`：默认 doubao-seed-2-1-pro-260915 / doubao-seedream-5-0-pro
- 可选：`ARK_BASE_URL`（默认 https://ark.cn-beijing.volces.com/api/v3）
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`：Turnstile Site Key（前端渲染验证码；配了才显示）
- `TURNSTILE_SECRET_KEY`：Turnstile Secret Key（服务端验证；配了才启用 captcha 插件，未配则人机验证整体停用、登录注册不受影响）
- `CRON_SECRET`：定时情话端点鉴权密钥（缺失则 `/api/cron/love-note` 恒返回 401）

## 定时任务（每日情话）
- 端点：`GET|POST /api/cron/love-note`，鉴权用 `Authorization: Bearer <CRON_SECRET>` 或 `?token=<CRON_SECRET>`；未配置 `CRON_SECRET` 时一律 401
- 触发：外部 cron（如 cron-job.org）每日 **16:00 Asia/Shanghai**（即 08:00 UTC）调用一次；扣子工程本身无定时能力，必须外部触发
- 逻辑：取每个用户「最近一条 role=user 消息」对应的角色 → 当天该 user+character 已有 assistant 消息则跳过（幂等 + 当天已聊过不打扰）→ LLM 生成情话（失败回退 `src/lib/love-notes.ts` 模板）→ 写入 messages（role=assistant）
- 演算：加 `?dry=1` 只统计不写库，用于上线前验证

## 数据库建表清单（Neon 首次部署必做）
1. 执行 `better-auth_migrations/2026-12-20T02-25-56.953Z.sql`（user/session/account/verification 4 表 + 索引）
2. 创建业务表 messages（user_id/character_id/role/content/image_url/created_at）与 memories（user_id/character_id/memory/updated_at，唯一键 user_id+character_id）

## 用户偏好与长期约束
- Node 项目只用 pnpm，禁止 npm/yarn
- 对用户称呼角色用中文，不暴露内部技术细节
- 端口：预览对外只暴露 5000；9000 禁用

## 常见问题和预防
- `/api/auth/*`、`/api/messages` 500 + `connect ECONNREFUSED 127.0.0.1:5432`：`DATABASE_URL` 未配置或空，检查 `.env`/部署环境变量；登录类接口 500 先确认 BetterAuth 4 表已建
- `/api/messages` 401：未登录（无 BetterAuth cookie）；首次使用先登录/注册
- `/api/chat`、`/api/image` 500：`ARK_API_KEY` 未配置或 Key 无效；超时为方舟侧限流
- 登录请求被拒绝/CSRF 报错：`BETTER_AUTH_URL` 未配置或与实际访问域名不一致（trustedOrigins 只含 localhost:3000 与 BETTER_AUTH_URL）
- 登录/注册报"请先完成人机验证"或验证失败：`NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` 配置不全或 Site/Secret 不匹配（同一 Turnstile 站点）；未配 key 时功能自动停用属正常降级
- 部署后登录页不显示验证码：`/login` 已改为动态渲染（`force-dynamic`），由 Server Component 在**运行期**读取 `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 传给客户端组件，不依赖 build 阶段内联；若仍不显示，确认部署平台生产环境已配置该变量并已重新部署，且 Cloudflare Turnstile 站点的域名白名单包含当前访问域名
- 图片 URL 仅方舟侧 24h 有效，代码已落盘 `public/generated` 持久化（目录 git 忽略）
- 每日情话没收到：先看 `/api/cron/love-note` 是否 401（`CRON_SECRET` 未配或 cron 未带 token）；再看返回的 `skipped` 是否因为该用户当天已聊过；16 点未触发则检查外部 cron 时区是否设为 Asia/Shanghai