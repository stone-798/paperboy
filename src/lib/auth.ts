import { betterAuth } from "better-auth";
import { captcha } from "better-auth/plugins";
import { Pool } from "pg";

// dev 热重载缓存连接池，避免泄漏
const globalForAuth = globalThis as unknown as { authPool?: Pool };
const pool =
  globalForAuth.authPool ??
  new Pool({ connectionString: process.env.DATABASE_URL });
if (process.env.NODE_ENV !== "production") globalForAuth.authPool = pool;

// 配了 TURNSTILE_SECRET_KEY 才启用人机验证，保护 sign-up / sign-in
const turnstileSecretKey = process.env.TURNSTILE_SECRET_KEY;
const plugins = turnstileSecretKey
  ? [
      captcha({
        provider: "cloudflare-turnstile",
        secretKey: turnstileSecretKey,
      }),
    ]
  : [];

export const auth = betterAuth({
  database: pool,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // 暂不强制邮箱验证
    minPasswordLength: 6,
  },
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: [
    "http://localhost:3000",
    process.env.BETTER_AUTH_URL ?? "",
  ].filter(Boolean) as string[],
  plugins,
});
