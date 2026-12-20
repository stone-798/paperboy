import { NextRequest, NextResponse } from "next/server";
import { addMessage, listMessages, getMemory, saveMemory } from "@/lib/db";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

// 从 BetterAuth 会话取当前登录用户 id，不信任前端传值
async function getSessionUserId(req: NextRequest): Promise<string | null> {
  const session = await auth.api.getSession({ headers: req.headers });
  return session?.user?.id ?? null;
}

// 拉取当前用户与某角色的聊天记录 + 记忆
export async function GET(req: NextRequest) {
  const userId = await getSessionUserId(req);
  const characterId = req.nextUrl.searchParams.get("characterId");
  if (!userId) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  if (!characterId) {
    return NextResponse.json({ error: "缺少 characterId" }, { status: 400 });
  }

  try {
    const [messages, memory] = await Promise.all([
      listMessages(userId, characterId),
      getMemory(userId, characterId),
    ]);
    return NextResponse.json({ messages, memory });
  } catch (error) {
    console.error("Messages GET error:", error);
    return NextResponse.json({ error: "读取记录失败" }, { status: 500 });
  }
}

// kind=message 写消息；kind=memory 覆盖记忆
export async function POST(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { characterId, kind } = body as {
      characterId?: string;
      kind?: "message" | "memory";
      role?: "user" | "assistant";
      content?: string;
      imageUrl?: string;
      memory?: string;
    };

    if (!characterId) {
      return NextResponse.json({ error: "缺少 characterId" }, { status: 400 });
    }

    if (kind === "memory") {
      await saveMemory(userId, characterId, body.memory ?? "");
    } else {
      await addMessage({
        userId,
        characterId,
        role: body.role === "user" ? "user" : "assistant",
        content: body.content,
        imageUrl: body.imageUrl,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Messages POST error:", error);
    return NextResponse.json({ error: "保存失败" }, { status: 500 });
  }
}
