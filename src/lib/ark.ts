/**
 * 火山方舟（Volcengine Ark）API 服务层
 * 契约来源（已核对官方 OpenAPI schema）：
 * - LLM:   POST https://ark.cn-beijing.volces.com/api/v3/chat/completions   (required: model, messages)
 * - 图像:  POST https://ark.cn-beijing.volces.com/api/v3/images/generations  (required: model)
 * - TTS:   POST https://openspeech.bytedance.com/api/v3/plan/tts/unidirectional
 *          Header 需 X-Api-Key（Agent Plan 专属 Key）+ X-Api-Resource-Id: seed-tts-2.0
 *          响应为 NDJSON，逐行 { code, data(base64) }，code=20000000 表示结束
 */

const ARK_BASE_URL =
  process.env.ARK_BASE_URL || "https://ark.cn-beijing.volces.com/api/v3";

function getApiKey(): string {
  const key = process.env.ARK_API_KEY;
  if (!key) throw new Error("ARK_API_KEY 未配置");
  return key;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/**
 * LLM 对话
 */
export async function chatLLM(
  messages: ChatMessage[],
  userMemory: string
): Promise<string> {
  const model = process.env.ARK_LLM_MODEL || "doubao-seed-2-1-pro-260915";

  // 把用户记忆注入到最后一条 user 消息
  let finalMessages = messages;
  if (userMemory) {
    const last = messages[messages.length - 1];
    finalMessages = [
      ...messages.slice(0, -1),
      {
        role: "user",
        content: `【关于她的一些事：${userMemory}】\n\n${last.content}`,
      },
    ];
  }

  const res = await fetch(`${ARK_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: finalMessages,
      // 聊天场景关闭深度思考，降低首字延迟
      thinking: { type: "disabled" },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LLM 调用失败 [${res.status}]: ${errText}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM 返回为空");
  return content;
}

/**
 * 图像生成（Seedream）
 * @param prompt 图像描述
 * @param referenceImage 参考图 base64（data:image/...;base64,...），传入则图生图，可锚定人物身份保持一致
 * 返回图片 URL
 */
export async function generateImage(
  prompt: string,
  referenceImage?: string
): Promise<string> {
  const model = process.env.ARK_IMAGE_MODEL || "doubao-seedream-5-0-pro";

  const body: Record<string, unknown> = {
    model,
    prompt,
    size: "2K",
    output_format: "jpeg",
    response_format: "url",
    watermark: false,
  };
  if (referenceImage) {
    body.image = referenceImage;
  }

  const res = await fetch(`${ARK_BASE_URL}/images/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`图像生成失败 [${res.status}]: ${errText}`);
  }

  const data = await res.json();
  const imageUrl = data?.data?.[0]?.url;
  if (!imageUrl) throw new Error("图像生成返回为空");
  return imageUrl;
}
