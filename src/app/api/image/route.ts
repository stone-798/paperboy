import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "@/lib/ark";
import { getCharacter } from "@/lib/characters";
import fs from "fs";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { characterId } = body as { characterId: string };

    const character = getCharacter(characterId);
    if (!character) {
      return NextResponse.json({ error: "角色不存在" }, { status: 404 });
    }

    // 读取角色基准图（头像）作为参考图，锚定人物身份，保证每次发图是同一个人
    let referenceImage: string | undefined;
    try {
      const avatarPath = path.join(process.cwd(), "public", character.avatar);
      const buffer = fs.readFileSync(avatarPath);
      referenceImage = `data:image/jpeg;base64,${buffer.toString("base64")}`;
    } catch {
      // 基准图缺失则退化为纯文生图
    }

    // 随机选一个生活化场景（英文 prompt + "same man" 锚定，人物一致性最佳）
    const scenes = character.photoScenes;
    const scene = scenes[Math.floor(Math.random() * scenes.length)];
    const prompt = `same man, ${scene}, selfie angle, photorealistic, high detail`;

    const imageUrl = await generateImage(prompt, referenceImage);

    // 方舟图片 URL 仅 24 小时有效，立即下载到 public/generated 持久化
    let localUrl = imageUrl;
    try {
      const resp = await fetch(imageUrl);
      if (resp.ok) {
        const buffer = Buffer.from(await resp.arrayBuffer());
        const dir = path.join(process.cwd(), "public", "generated");
        await mkdir(dir, { recursive: true });
        const filename = `${randomUUID()}.jpg`;
        await writeFile(path.join(dir, filename), buffer);
        localUrl = `/generated/${filename}`;
      }
    } catch (e) {
      console.error("图片落盘失败，降级返回原始 URL:", e);
    }

    return NextResponse.json({ imageUrl: localUrl });
  } catch (error) {
    console.error("Image API error:", error);
    return NextResponse.json(
      { error: "图片生成失败" },
      { status: 500 }
    );
  }
}
