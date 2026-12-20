"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { characters, getCharacter, type Character } from "@/lib/characters";
import { authClient } from "@/lib/auth-client";
import VoiceBubble from "@/components/VoiceBubble";
import Avatar from "@/components/Avatar";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  imageLoading?: boolean;
}

// 随机发照片的概率（每轮 1/8）
const IMAGE_TRIGGER_RATE = 0.12;

// 用户主动要照片的关键词（命中则必发图，不再靠随机）
const PHOTO_KEYWORDS = [
  "照片", "图片", "相片", "看看你", "看你", "自拍", "长什么样",
  "样子", "帅不帅", "给我看", "爆照", "露脸", "发图", "你的脸",
  "颜值", "照骗", "玉照", "全身照", "半身照", "发张", "来一张",
];
const wantsPhoto = (text: string): boolean =>
  PHOTO_KEYWORDS.some((k) => text.includes(k));

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center text-gray-400">
          加载中...
        </div>
      }
    >
      <ChatContent />
    </Suspense>
  );
}

function ChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const characterId = searchParams.get("character") || characters[0].id;
  const character: Character =
    getCharacter(characterId) || characters[0];

  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [userMemory, setUserMemory] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 未登录跳转登录页（保留当前路径作为回跳地址）
  useEffect(() => {
    if (!isPending && !user) {
      const redirect =
        (typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : "") || "/chat";
      router.replace(`/login?redirect=${encodeURIComponent(redirect)}`);
    }
  }, [isPending, user, router]);

  const userId = user?.id ?? "";

  // 从数据库加载历史消息与记忆
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(
          `/api/messages?userId=${userId}&characterId=${characterId}`
        );
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        if (cancelled) return;

        setUserMemory(data.memory || "");
        if (data.messages?.length) {
          setMessages(
            data.messages.map(
              (m: {
                id: number;
                role: "user" | "assistant";
                content: string;
                imageUrl: string;
              }) => ({
                id: String(m.id),
                role: m.role,
                content: m.content,
                imageUrl: m.imageUrl || undefined,
              })
            )
          );
        } else {
          setMessages([
            {
              id: "greeting",
              role: "assistant",
              content: character.greeting,
            },
          ]);
        }
      } catch {
        if (!cancelled) {
          setMessages([
            {
              id: "greeting",
              role: "assistant",
              content: character.greeting,
            },
          ]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, characterId, character]);

  // 写入数据库（失败静默，不阻塞聊天）
  const persist = useCallback(
    (payload: {
      role?: "user" | "assistant";
      content?: string;
      imageUrl?: string;
      kind?: "message" | "memory";
      memory?: string;
    }) => {
      if (!userId) return;
      fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, characterId, kind: "message", ...payload }),
      }).catch(() => {});
    },
    [userId, characterId]
  );

  // 滚动到底部
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, scrollToBottom]);

  // 生成图片（异步）
  const generateImage = async (msgId: string, charId: string) => {
    try {
      const res = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId: charId }),
      });
      if (!res.ok) throw new Error("Image failed");
      const data = await res.json();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, imageUrl: data.imageUrl, imageLoading: false }
            : m
        )
      );
      persist({ role: "assistant", content: "", imageUrl: data.imageUrl });
    } catch {
      // 图片失败：移除该条消息
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    }
  };

  // 更新用户记忆（写入数据库）
  const updateMemory = (userText: string) => {
    const newMemory = userMemory
      ? `${userMemory}；${userText}`
      : userText;
    const trimmed = newMemory.slice(-500);
    setUserMemory(trimmed);
    persist({ kind: "memory", memory: trimmed });
  };

  // 发送消息
  const handleSend = async () => {
    const text = input.trim();
    if (!text || isTyping) return;
    const shouldPhoto = wantsPhoto(text);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);
    updateMemory(text);
    persist({ role: "user", content: text });

    try {
      // 构造历史消息（不含 system prompt，后端会加）
      const history = messages
        .filter((m) => !m.imageUrl || m.role === "user")
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId,
          messages: [...history, { role: "user", content: text }],
          userMemory,
        }),
      });

      let reply: string;
      if (!res.ok) {
        // LLM 失败：用预设兜底回复
        reply =
          character.fallbackReplies[
            Math.floor(Math.random() * character.fallbackReplies.length)
          ];
      } else {
        const data = await res.json();
        reply = data.reply;
      }

      const replyMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: reply,
      };
      setMessages((prev) => [...prev, replyMsg]);
      setIsTyping(false);
      persist({ role: "assistant", content: reply });

      // 触发发照片：用户主动要图（必发）或 随机惊喜
      if (shouldPhoto || Math.random() < IMAGE_TRIGGER_RATE) {
        const imageMsg: Message = {
          id: (Date.now() + 2).toString(),
          role: "assistant",
          content: "",
          imageLoading: true,
        };
        setMessages((prev) => [...prev, imageMsg]);
        generateImage(imageMsg.id, characterId);
      }
    } catch {
      setIsTyping(false);
      const reply =
        character.fallbackReplies[
          Math.floor(Math.random() * character.fallbackReplies.length)
        ];
      const replyMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: reply,
      };
      setMessages((prev) => [...prev, replyMsg]);
      persist({ role: "assistant", content: reply });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 不同角色的语调差异（浏览器 TTS）
  const tone =
    character.id === "sunny"
      ? { rate: 1.15, pitch: 1.3 }
      : character.id === "cool"
      ? { rate: 0.9, pitch: 0.8 }
      : { rate: 0.95, pitch: 0.9 };

  if (isPending || !user) {
    return (
      <div className="h-screen flex items-center justify-center text-gray-400 bg-wechat-bg">
        加载中...
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-wechat-bg max-w-md mx-auto">
      {/* 顶部导航栏 */}
      <div className="bg-wechat-header border-b border-wechat-border px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => window.history.back()}
          className="text-gray-600"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <Avatar character={character} className="w-9 h-9" />
        <div className="flex-1">
          <div className="font-medium text-gray-800">{character.name}</div>
          <div className="text-xs text-gray-500">{character.tagline}</div>
        </div>
        <button
          onClick={async () => {
            await authClient.signOut();
            router.push("/");
          }}
          className="text-xs text-gray-500 px-2 py-1"
        >
          退出
        </button>
      </div>

      {/* 消息列表 */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            } gap-2`}
          >
            {msg.role === "assistant" && (
              <Avatar character={character} className="w-8 h-8 text-sm" />
            )}

            <div
              className={`max-w-[75%] ${
                msg.role === "user" ? "items-end" : "items-start"
              } flex flex-col gap-1`}
            >
              {/* 图片消息 */}
              {msg.imageLoading && (
                <div className="bg-white rounded-lg p-3">
                  <div className="w-40 h-40 bg-gray-200 animate-pulse rounded" />
                </div>
              )}
              {msg.imageUrl && (
                <img
                  src={msg.imageUrl}
                  alt="照片"
                  className="rounded-lg max-w-full max-h-60 object-cover"
                />
              )}

              {/* 文字消息 */}
              {msg.content && (
                <div
                  className={`px-3 py-2 rounded-lg text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-wechat-bubble text-gray-800"
                      : "bg-wechat-bubbleOther text-gray-800"
                  }`}
                >
                  {msg.content}
                </div>
              )}

              {/* 语音条（浏览器 TTS 朗读） */}
              {msg.role === "assistant" && msg.content && (
                <div className="px-3 py-1.5 rounded-lg bg-wechat-bubbleOther">
                  <VoiceBubble
                    text={msg.content}
                    rate={tone.rate}
                    pitch={tone.pitch}
                  />
                </div>
              )}
            </div>
          </div>
        ))}

        {/* 正在输入 */}
        {isTyping && (
          <div className="flex justify-start gap-2">
            <Avatar character={character} className="w-8 h-8 text-sm" />
            <div className="bg-white rounded-lg px-3 py-2">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 输入框 */}
      <div className="bg-wechat-input border-t border-wechat-border px-3 py-2">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="说点什么..."
            className="flex-1 bg-white rounded-lg px-3 py-2 text-sm outline-none border border-transparent focus:border-green-400"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  );
}
