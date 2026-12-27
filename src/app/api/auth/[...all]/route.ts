import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { validatePassword } from "@/lib/password";

const handler = toNextJsHandler(auth.handler);

export const GET = handler.GET;

// 服务端兜底：BetterAuth 仅校验密码长度，组合规则（字母+数字+符号）在此拦截
export async function POST(req: Request) {
  const url = new URL(req.url);
  if (url.pathname.endsWith("/sign-up/email")) {
    const body = await req.json().catch(() => null);
    if (body && typeof body === "object" && "password" in body) {
      const result = validatePassword(String(body.password ?? ""));
      if (!result.ok) {
        return NextResponse.json({ message: result.message }, { status: 400 });
      }
      // body 流已消费，重建 request 再交给 handler（删掉旧 content-length 让其重算）
      const headers = new Headers(req.headers);
      headers.delete("content-length");
      const newReq = new Request(req.url, {
        method: req.method,
        headers,
        body: JSON.stringify(body),
      });
      return handler.POST(newReq);
    }
  }
  return handler.POST(req);
}
