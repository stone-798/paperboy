"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { authClient } from "@/lib/auth-client";
import { validatePassword, PASSWORD_RULE_TEXT } from "@/lib/password";

// 内联 SVG，避免引入图标库依赖
function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {open ? (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19M6.61 6.61A18.5 18.5 0 0 0 2 12s3.5 8 10 8a9.12 9.12 0 0 0 4.9-1.34" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="2" y1="2" x2="22" y2="22" />
        </>
      )}
    </svg>
  );
}

export function LoginForm({ siteKey }: { siteKey?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);

  const isRegister = mode === "register";
  const passwordCheck = validatePassword(password);
  const confirmMatch = confirmPassword === password;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // 启用人机验证时，没拿到 token 不允许提交
    if (siteKey && !turnstileToken) {
      setError("请先完成人机验证");
      return;
    }
    // 注册：前端先行校验（与服务端规则一致）
    if (isRegister) {
      if (!passwordCheck.ok) {
        setError(passwordCheck.message);
        return;
      }
      if (!confirmMatch) {
        setError("两次输入的密码不一致");
        return;
      }
    }
    setLoading(true);
    try {
      const fetchOptions = turnstileToken
        ? { headers: { "x-captcha-response": turnstileToken } }
        : undefined;
      if (isRegister) {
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

  const toggleMode = () => {
    setMode(mode === "login" ? "register" : "login");
    setError("");
    setConfirmPassword("");
    turnstileRef.current?.reset();
    setTurnstileToken("");
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-pink-50 to-purple-50 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm p-6">
        <h1 className="text-2xl font-bold text-gray-800 text-center mb-1">
          纸片人男友
        </h1>
        <p className="text-gray-500 text-center text-sm mb-6">
          {isRegister ? "注册账号，开始你的恋爱" : "登录后聊天记录多设备同步"}
        </p>

        <form onSubmit={submit} className="space-y-3">
          {isRegister && (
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

          {/* 密码框 + 眼睛显隐 */}
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? `密码（${PASSWORD_RULE_TEXT}）` : "密码"}
              className="w-full bg-gray-50 rounded-lg px-3 py-2.5 pr-10 text-sm outline-none border border-transparent focus:border-pink-300"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
              tabIndex={-1}
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
          {isRegister && (
            <p
              className={`-mt-2 text-xs ${
                password
                  ? passwordCheck.ok
                    ? "text-green-500"
                    : "text-red-500"
                  : "text-gray-400"
              }`}
            >
              {password
                ? passwordCheck.ok
                  ? "✓ 密码符合要求"
                  : passwordCheck.message
                : PASSWORD_RULE_TEXT}
            </p>
          )}

          {/* 确认密码框 + 眼睛显隐（仅注册） */}
          {isRegister && (
            <>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="再次输入密码"
                  className="w-full bg-gray-50 rounded-lg px-3 py-2.5 pr-10 text-sm outline-none border border-transparent focus:border-pink-300"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                  tabIndex={-1}
                  aria-label={showConfirm ? "隐藏密码" : "显示密码"}
                >
                  <EyeIcon open={showConfirm} />
                </button>
              </div>
              <p
                className={`-mt-2 text-xs ${
                  confirmPassword
                    ? confirmMatch
                      ? "text-green-500"
                      : "text-red-500"
                    : "text-gray-400"
                }`}
              >
                {confirmPassword
                  ? confirmMatch
                    ? "✓ 两次密码一致"
                    : "两次输入的密码不一致"
                  : "请再次输入密码"}
              </p>
            </>
          )}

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
            {loading ? "处理中..." : isRegister ? "注册" : "登录"}
          </button>
        </form>

        <p className="text-center text-xs text-gray-500 mt-4">
          {isRegister ? "已有账号？" : "还没有账号？"}
          <button
            onClick={toggleMode}
            className="text-pink-500 font-medium ml-1"
          >
            {isRegister ? "去登录" : "去注册"}
          </button>
        </p>
      </div>
    </div>
  );
}
