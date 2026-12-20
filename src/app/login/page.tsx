"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gradient-to-b from-pink-50 to-purple-50 flex items-center justify-center text-gray-400">
          加载中...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // 配了 NEXT_PUBLIC_TURNSTILE_SITE_KEY 才渲染人机验证
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // 启用人机验证时，没拿到 token 不允许提交
    if (siteKey && !turnstileToken) {
      setError("请先完成人机验证");
      return;
    }
    setLoading(true);
    try {
      const fetchOptions = turnstileToken
        ? { headers: { "x-captcha-response": turnstileToken } }
        : undefined;
      if (mode === "register") {
        const res = await authClient.signUp.email({
          email,
          password,
          name: name || email.split("@")[0],
          fetchOptions,
        });
        if (res.error) throw new Error(res.error.message || "注册失败");
      } else {
        const res = await authClient.signIn.email({
          email,
          password,
          fetchOptions,
        });
        if (res.error) throw new Error(res.error.message || "登录失败");
      }
      const redirect = searchParams.get("redirect") || "/";
      router.push(redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setLoading(false);
      // token 一次性，用完重置
      turnstileRef.current?.reset();
      setTurnstileToken("");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-pink-50 to-purple-50 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm p-6">
        <h1 className="text-2xl font-bold text-gray-800 text-center mb-1">
          纸片人男友
        </h1>
        <p className="text-gray-500 text-center text-sm mb-6">
          {mode === "login" ? "登录后聊天记录多设备同步" : "注册账号，开始你的恋爱"}
        </p>

        <form onSubmit={submit} className="space-y-3">
          {mode === "register" && (
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="昵称（可选）"
              className="w-full bg-gray-50 rounded-lg px-3 py-2.5 text-sm outline-none border border-transparent focus:border-pink-300"
            />
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="邮箱"
            className="w-full bg-gray-50 rounded-lg px-3 py-2.5 text-sm outline-none border border-transparent focus:border-pink-300"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="密码（至少 6 位）"
            className="w-full bg-gray-50 rounded-lg px-3 py-2.5 text-sm outline-none border border-transparent focus:border-pink-300"
          />

          {siteKey && (
            <div className="flex justify-center">
              <Turnstile
                ref={turnstileRef}
                siteKey={siteKey}
                onSuccess={(token) => setTurnstileToken(token)}
                onExpire={() => setTurnstileToken("")}
                onError={() => setTurnstileToken("")}
                options={{ theme: "light", language: "zh-CN" }}
              />
            </div>
          )}

          {error && (
            <p className="text-red-500 text-xs text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-pink-500 to-rose-400 text-white py-2.5 rounded-lg text-sm font-medium disabled:opacity-50"
          >
            {loading ? "处理中..." : mode === "login" ? "登录" : "注册"}
          </button>
        </form>

        <p className="text-center text-xs text-gray-500 mt-4">
          {mode === "login" ? "还没有账号？" : "已有账号？"}
          <button
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
              turnstileRef.current?.reset();
              setTurnstileToken("");
            }}
            className="text-pink-500 font-medium ml-1"
          >
            {mode === "login" ? "去注册" : "去登录"}
          </button>
        </p>
      </div>
    </div>
  );
}
