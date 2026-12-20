import { betterAuth } from "better-auth";
import { Pool } from "pg";

// dev 热重载缓存连接池，避免泄漏
const globalForAuth = globalThis as unknown as { authPool?: Pool };
const pool =
  globalForAuth.authPool ??
  new Pool({ connectionString: process.env.DATABASE_URL });
if (process.env.NODE_ENV !== "production") globalForAuth.authPool = pool;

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
});
