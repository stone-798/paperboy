import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

// 强制动态渲染：让 Server Component 在每次请求时运行时读取环境变量，
// 避免 NEXT_PUBLIC_TURNSTILE_SITE_KEY 在 next build 构建期被内联固化
// （部分部署平台只在运行期注入环境变量，构建期拿不到，导致前端 siteKey 为空）
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gradient-to-b from-pink-50 to-purple-50 flex items-center justify-center text-gray-400">
          加载中...
        </div>
      }
    >
      <LoginForm siteKey={siteKey} />
    </Suspense>
  );
}
