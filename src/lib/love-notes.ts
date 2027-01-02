import { chatLLM, type ChatMessage } from "@/lib/ark";
import type { Character } from "@/lib/characters";

// LLM 不可用时的兜底情话，按角色口吻区分，避免风格串味
const fallbackNotes: Record<string, string[]> = {
  boss: [
    "宝贝，四点了。忙到现在还没喝口水吧？先歇一会儿，剩下的我来。",
    "丫头，窗外的光刚好。突然就想你了，晚上早点回来。",
    "这个点容易犯困，别硬撑。想吃什么，我让人送过去。",
    "宝贝，今天有好好吃饭吗？我不在你身边，也要照顾好自己。",
    "忙完给我回个消息。不用回很多，一个「嗯」我就放心了。",
  ],
  sunny: [
    "哈哈哈下午好呀！刚烤好一炉曲奇，第一个想到的就是你~",
    "呀，四点了！你今天有没有遇到开心的小事？说给我听嘛。",
    "刚忙完一阵，突然好想你呀。给你比个心！",
    "喂喂，不许偷懒哦！等下我弹首歌给你听好不好？",
    "今天阳光超好的，好想拉你出去走走呀。",
  ],
  cool: [
    "四点了。喝点水。",
    "嗯……有点想你。就这样。",
    "外面风大，出门记得加件衣服。",
    "忙完了吗。忙完说一声，我在。",
    "刚才看到一样东西，很像你。回头给你。",
  ],
};

const genericNotes = [
  "下午好，突然有点想你。",
  "忙到这个时候了，记得歇一会儿。",
];

export function pickFallbackNote(characterId: string): string {
  const pool = fallbackNotes[characterId] ?? genericNotes;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * 生成一条「主动发出」的情话。
 * LLM 失败或返回空时回退到预置模板，保证每天都有内容。
 */
export async function generateLoveNote(
  character: Character,
  memory: string
): Promise<string> {
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `${character.systemPrompt}

【当前任务】现在是下午四点，你要主动给她发一条消息，这不是回复，是你主动开口。
结合你平时的说话口吻，说一句关心或情话。
只输出这一条消息本身，1-2 句，不要加引号，不要任何解释，不要 markdown。`,
    },
    { role: "user", content: "（现在轮到你主动开口了）" },
  ];

  try {
    const raw = await chatLLM(messages, memory);
    const cleaned = raw
      .trim()
      .replace(/^["'“”「」]+|["'“”「」]+$/g, "")
      .trim()
      .slice(0, 200);
    return cleaned || pickFallbackNote(character.id);
  } catch (error) {
    console.error("generateLoveNote fallback:", character.id, error);
    return pickFallbackNote(character.id);
  }
}
