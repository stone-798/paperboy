import { NextRequest, NextResponse } from "next/server";
import { chatLLM, ChatMessage } from "@/lib/ark";
import { getCharacter } from "@/lib/characters";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { characterId, messages, userMemory } = body as {
      characterId: string;
      messages: { role: "user" | "assistant"; content: string }[];
      userMemory: string;
    };

    const character = getCharacter(characterId);
    if (!character) {
      return NextResponse.json({ error: "角色不存在" }, { status: 404 });
    }

    // 构造完整消息列表：system prompt + 历史
    const fullMessages: ChatMessage[] = [
      { role: "system", content: character.systemPrompt },
      ...messages,
    ];

    const reply = await chatLLM(fullMessages, userMemory);

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "消息发送失败，请重试" },
      { status: 500 }
    );
  }
}
