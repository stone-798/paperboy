import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/lib/characters";
import {
  addMessage,
  getMemory,
  hasAssistantMessageBetween,
  listLoveNoteTargets,
} from "@/lib/db";
import { generateLoveNote } from "@/lib/love-notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;
// Asia/Shanghai 固定 UTC+8，无夏令时
const TZ_OFFSET_MS = 8 * 3_600_000;

/** 当前「上海时区今天」的毫秒区间 [start, end) */
function shanghaiDayRange(now = Date.now()): { start: number; end: number } {
  const shifted = now + TZ_OFFSET_MS;
  const dayStart = Math.floor(shifted / DAY_MS) * DAY_MS - TZ_OFFSET_MS;
  return { start: dayStart, end: dayStart + DAY_MS };
}

/**
 * 鉴权：Authorization: Bearer <CRON_SECRET>，或 ?token=<CRON_SECRET>
 * 未配置 CRON_SECRET 时一律拒绝，避免端点裸奔被刷。
 */
function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  if (req.headers.get("authorization") === `Bearer ${secret}`) return true;
  return req.nextUrl.searchParams.get("token") === secret;
}

async function run(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // ?dry=1 只演算不发消息，用于上线前验证
  const dryRun = req.nextUrl.searchParams.get("dry") === "1";
  const { start, end } = shanghaiDayRange();

  try {
    const targets = await listLoveNoteTargets();
    const stats = {
      total: targets.length,
      sent: 0,
      skipped: 0,
      failed: 0,
      dryRun,
    };

    // 小并发，避免瞬时打爆方舟限流
    const CONCURRENCY = 3;
    let cursor = 0;

    const worker = async () => {
      while (cursor < targets.length) {
        const target = targets[cursor++];
        const character = getCharacter(target.characterId);
        if (!character) {
          stats.skipped++;
          continue;
        }
        try {
          // 今天已经聊过（含重复触发）就跳过，保证幂等且不打扰
          if (
            await hasAssistantMessageBetween(
              target.userId,
              target.characterId,
              start,
              end
            )
          ) {
            stats.skipped++;
            continue;
          }
          const memory = await getMemory(target.userId, target.characterId);
          const content = await generateLoveNote(character, memory);
          if (!dryRun) {
            await addMessage({
              userId: target.userId,
              characterId: target.characterId,
              role: "assistant",
              content,
            });
          }
          stats.sent++;
        } catch (error) {
          console.error("love-note failed:", target.userId, target.characterId, error);
          stats.failed++;
        }
      }
    };

    await Promise.all(
      Array.from(
        { length: Math.min(CONCURRENCY, Math.max(targets.length, 1)) },
        worker
      )
    );

    return NextResponse.json({ ok: true, ...stats });
  } catch (error) {
    console.error("love-note cron error:", error);
    return NextResponse.json({ error: "执行失败" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}

export async function POST(req: NextRequest) {
  return run(req);
}
