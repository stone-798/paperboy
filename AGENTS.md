## 项目概述
「纸片人男友」（paper-boyfriend）AI 虚拟男友 Web 应用：首页选择角色 → 进入聊天（火山方舟 LLM 对话，带角色人设与用户记忆）→ 可让角色生成生活照（Seedream 图生图，以头像基准图锚定人物一致性）→ 消息与记忆存入 Neon Postgres。无需注册，用户 ID 本地生成。

## 技术栈
- Next.js 14.2（App Router、SSR + API Routes）、React 18、TypeScript 5.5、Tailwind CSS 3
- 包管理器：pnpm（强制）；锁文件 pnpm-lock.yaml
- 数据库：Neon Postgres（`@neondatabase/serverless` Pool，服务端专用）
- 外部 AI：火山方舟 Ark（LLM chat/completions、Seedream 图像、TTS）

## 目录结构
- `src/app/`：页面（`/` 角色选择、`/character/[id]` 详情、`/chat` 聊天）与 API（`api/chat`、`api/image`、`api/messages`）
- `src/components/`：Avatar、VoiceBubble 等 UI 组件
- `src/lib/`：`characters.ts` 角色配置（人设/口吻/场景）、`ark.ts` 方舟服务层、`db.ts` Neon 数据层
- `public/avatars/` 角色头像基准图；`public/generated/` 生成的图片（git 忽略）
- `scripts/`：预览 build/run 脚本；`.cozeproj/scripts/`：部署 build/run 脚本

## 关键入口 / 核心模块
- API：`POST /api/chat`（characterId + messages[] + userMemory → LLM 回复）、`POST /api/image`（characterId → 图片 URL，落盘 public/generated）、`GET/POST /api/messages`（kind=message|memory，读写消息与记忆）
- 聊天页 `/chat` 通过 URL query `character` 定位角色

## 运行与预览
- 预览型（web）：`.coze` 的 `[dev]` 指向 `scripts/build.sh` / `scripts/run.sh`（run 从 `.preview` 读 `expose_port=5000`，绑定 0.0.0.0，Next dev 启动）
- 部署：`.coze [deploy]` 指向 `.cozeproj/scripts/deploy_build.sh` / `deploy_run.sh`（next build / next start --port 5000），profile=service/web
- 本地开发：`pnpm install && pnpm exec next dev --hostname 0.0.0.0 --port 5000`

## 环境变量（外部服务必需，缺则对应 API 返回 500）
- `ARK_API_KEY`：火山方舟 API Key（LLM 与图像共用；TTS 需单独的 Agent Plan Key `ARK_TTS_API_KEY`）
- `ARK_LLM_MODEL` / `ARK_IMAGE_MODEL`：默认 doubao-seed-2-1-pro-260915 / doubao-seedream-5-0-pro
- `DATABASE_URL`：Neon Postgres 连接串（表：messages、memories）
- 可选：`ARK_BASE_URL`（默认 https://ark.cn-beijing.volces.com/api/v3）

## 用户偏好与长期约束
- Node 项目只用 pnpm，禁止 npm/yarn
- 对用户称呼角色用中文，不暴露内部技术细节
- 端口：预览对外只暴露 5000；9000 禁用

## 常见问题和预防
- `/api/messages` 500 + Neon ErrorEvent：`DATABASE_URL` 未配置，检查 `.env`
- `/api/chat`、`/api/image` 500：`ARK_API_KEY` 未配置或 Key 无效；超时为方舟侧限流
- 图片 URL 仅方舟侧 24h 有效，代码已落盘 `public/generated` 持久化（目录 git 忽略）