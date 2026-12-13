"use client";

import { useParams, useRouter } from "next/navigation";
import { characters, getCharacter, type Character } from "@/lib/characters";
import Avatar from "@/components/Avatar";

// 资料项：图标 emoji + 标签 + 值（值为字符串或字符串数组）
interface ProfileItem {
  icon: string;
  label: string;
  value: string | string[];
}

export default function CharacterProfilePage() {
  const params = useParams();
  const router = useRouter();
  const id = (params?.id as string) || characters[0].id;
  const character: Character = getCharacter(id) || characters[0];

  const items: ProfileItem[] = [
    { icon: "🎂", label: "年龄", value: character.age },
    { icon: "💼", label: "职业", value: character.occupation },
    { icon: "🌟", label: "性格", value: character.personality },
    { icon: "🎵", label: "爱好", value: character.hobbies },
    { icon: "✨", label: "特长", value: character.skills },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-pink-50 to-purple-50">
      <div className="max-w-md mx-auto px-4 py-6 pb-28">
        {/* 顶部导航 */}
        <div className="flex items-center mb-6">
          <button
            onClick={() => router.push("/")}
            className="text-gray-600 -ml-1"
            aria-label="返回"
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
          <h1 className="flex-1 text-center font-semibold text-gray-800 -ml-5">
            他的资料
          </h1>
        </div>

        {/* 头像 + 名字 */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-28 h-28 rounded-full overflow-hidden shadow-md ring-4 ring-white">
            <Avatar character={character} className="w-full h-full text-4xl" />
          </div>
          <div className="mt-3 text-2xl font-bold text-gray-800">
            {character.name}
          </div>
          <div className="mt-1 text-sm px-3 py-0.5 rounded-full bg-pink-100 text-pink-600">
            {character.tagline}
          </div>
        </div>

        {/* 简介卡片（参考图：左文字 + 右图） */}
        <div className="bg-white rounded-2xl shadow-sm p-4 flex gap-3 mb-4">
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-gray-800 mb-1">关于他</div>
            <p className="text-sm text-gray-600 leading-relaxed">
              {character.intro}
            </p>
          </div>
          <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
            <Avatar character={character} className="w-full h-full text-2xl" />
          </div>
        </div>

        {/* 资料列表（参考图：图标 + 文字行） */}
        <div className="bg-white rounded-2xl shadow-sm divide-y divide-gray-100 overflow-hidden">
          {items.map((item) => (
            <div key={item.label} className="flex items-start gap-3 px-4 py-3">
              <span className="text-xl leading-none mt-0.5">{item.icon}</span>
              <span className="text-xs text-gray-400 w-10 shrink-0 mt-1">
                {item.label}
              </span>
              <div className="flex-1 text-sm text-gray-800 leading-relaxed">
                {Array.isArray(item.value) ? (
                  <div className="flex flex-wrap gap-1.5">
                    {item.value.map((v) => (
                      <span
                        key={v}
                        className="px-2 py-0.5 rounded-full bg-pink-50 text-pink-600 text-xs"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                ) : (
                  item.value
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 底部固定按钮 */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur border-t border-gray-100 px-4 py-3">
        <div className="max-w-md mx-auto flex gap-3">
          <button
            onClick={() => router.push("/")}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 text-sm font-medium active:scale-[0.98]"
          >
            换一个
          </button>
          <button
            onClick={() => router.push(`/chat?character=${character.id}`)}
            className="flex-[2] py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 text-white text-sm font-medium shadow-sm active:scale-[0.98]"
          >
            开始聊天
          </button>
        </div>
      </div>
    </div>
  );
}
