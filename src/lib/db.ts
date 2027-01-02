/**
 * Neon Postgres 数据访问层（仅服务端使用）
 */
import { Pool } from "@neondatabase/serverless";

const globalForDb = globalThis as unknown as {
  neonPool?: Pool;
  neonPoolUrl?: string;
};

const connectionString = process.env.DATABASE_URL ?? "";

// dev 热重载会重复执行模块，缓存到 globalThis 避免连接池泄漏；
// 同时比对连接串，切换 DATABASE_URL 后自动重建，防止仍连旧库
const pool =
  globalForDb.neonPool && globalForDb.neonPoolUrl === connectionString
    ? globalForDb.neonPool
    : new Pool({ connectionString });

if (process.env.NODE_ENV !== "production") {
  globalForDb.neonPool = pool;
  globalForDb.neonPoolUrl = connectionString;
}

export interface StoredMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  imageUrl: string;
  createdAt: number;
}

export async function addMessage(input: {
  userId: string;
  characterId: string;
  role: "user" | "assistant";
  content?: string;
  imageUrl?: string;
}): Promise<void> {
  await pool.query(
    `INSERT INTO messages (user_id, character_id, role, content, image_url, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      input.userId,
      input.characterId,
      input.role,
      input.content ?? "",
      input.imageUrl ?? "",
      Date.now(),
    ]
  );
}

/** 返回最近 limit 条，按时间正序 */
export async function listMessages(
  userId: string,
  characterId: string,
  limit = 100
): Promise<StoredMessage[]> {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT id, role, content, image_url, created_at
       FROM messages
       WHERE user_id = $1 AND character_id = $2
       ORDER BY created_at DESC, id DESC
       LIMIT $3
     ) t ORDER BY created_at ASC, id ASC`,
    [userId, characterId, limit]
  );

  return rows.map((r) => ({
    id: Number(r.id),
    role: r.role,
    content: r.content,
    imageUrl: r.image_url,
    createdAt: Number(r.created_at),
  }));
}

export async function getMemory(
  userId: string,
  characterId: string
): Promise<string> {
  const { rows } = await pool.query(
    `SELECT memory FROM memories WHERE user_id = $1 AND character_id = $2`,
    [userId, characterId]
  );
  return rows[0]?.memory ?? "";
}

export async function saveMemory(
  userId: string,
  characterId: string,
  memory: string
): Promise<void> {
  await pool.query(
    `INSERT INTO memories (user_id, character_id, memory, updated_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, character_id)
     DO UPDATE SET memory = EXCLUDED.memory, updated_at = EXCLUDED.updated_at`,
    [userId, characterId, memory.slice(-500), Date.now()]
  );
}

export interface LoveNoteTarget {
  userId: string;
  characterId: string;
}

/**
 * 定时情话的发送目标：每个用户「最近一次主动发消息」的那个角色。
 * 只统计 role='user'，避免把定时任务自己写的消息算成互动。
 */
export async function listLoveNoteTargets(): Promise<LoveNoteTarget[]> {
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (user_id) user_id, character_id
     FROM (
       SELECT user_id, character_id, MAX(created_at) AS last_at
       FROM messages
       WHERE role = 'user'
       GROUP BY user_id, character_id
     ) agg
     ORDER BY user_id, last_at DESC`
  );
  return rows.map((r) => ({
    userId: r.user_id as string,
    characterId: r.character_id as string,
  }));
}

/** 指定毫秒区间内是否已有助手消息，用于定时任务幂等与「当天已互动就不打扰」 */
export async function hasAssistantMessageBetween(
  userId: string,
  characterId: string,
  startMs: number,
  endMs: number
): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM messages
     WHERE user_id = $1 AND character_id = $2 AND role = 'assistant'
       AND created_at >= $3 AND created_at < $4
     LIMIT 1`,
    [userId, characterId, startMs, endMs]
  );
  return rows.length > 0;
}
