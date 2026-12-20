"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { characters } from "@/lib/characters";
import { authClient } from "@/lib/auth-client";
import Avatar from "@/components/Avatar";

export default function HomePage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    router.push(`/character/${id}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-pink-50 to-purple-50 flex flex-col items-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* 登录状态 */}
        <div className="flex justify-end mb-3">
          {user ? (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>{user.email}</span>
              <button
                onClick={async () => {
                  await authClient.signOut();
                  router.refresh();
                }}
                className="text-pink-500"
              >
                退出
              </button>
            </div>
          ) : (
            <button
              onClick={() => router.push("/login")}
              className="text-xs text-pink-500 font-medium"
            >
              登录 / 注册
            </button>
          )}
        </div>

        {/* 标题 */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            纸片人男友
          </h1>
          <p className="text-gray-500 text-sm">选一个，开始今天的聊天吧</p>
        </div>

        {/* 角色卡片 */}
        <div className="space-y-4">
          {characters.map((char) => {
            return (
              <button
                key={char.id}
                onClick={() => handleSelect(char.id)}
                className="w-full bg-white rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 p-4 flex items-center gap-4 text-left active:scale-[0.98]"
              >
                <Avatar character={char} className="w-16 h-16 text-2xl" />

                {/* 角色信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-800">
                      {char.name}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-pink-100 text-pink-600">
                      {char.tagline}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1 truncate">
                    {char.description}
                  </p>
                </div>

                {/* 箭头 */}
                <svg
                  className="w-5 h-5 text-gray-300 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </button>
            );
          })}
        </div>

        {/* 底部提示 */}
        <p className="text-center text-xs text-gray-400 mt-8">
          登录后聊天记录多设备同步
        </p>
      </div>
    </div>
  );
}
