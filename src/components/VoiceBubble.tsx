"use client";

import { useState } from "react";

interface VoiceBubbleProps {
  text: string;
  /** 语速（不同角色可区分） */
  rate?: number;
  /** 音调（不同角色可区分） */
  pitch?: number;
}

/**
 * 微信风格语音条 —— 使用浏览器原生 SpeechSynthesis，零成本
 */
export default function VoiceBubble({
  text,
  rate = 1,
  pitch = 1,
}: VoiceBubbleProps) {
  const [playing, setPlaying] = useState(false);

  const handlePlay = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;

    if (playing) {
      synth.cancel();
      setPlaying(false);
      return;
    }

    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "zh-CN";
    utter.rate = rate;
    utter.pitch = pitch;

    // 优先挑中文男声
    const voices = synth.getVoices();
    const zhMale = voices.find(
      (v) => v.lang.startsWith("zh") && /male|男/i.test(v.name)
    );
    const zhAny = voices.find((v) => v.lang.startsWith("zh"));
    const chosen = zhMale || zhAny;
    if (chosen) utter.voice = chosen;

    utter.onend = () => setPlaying(false);
    utter.onerror = () => setPlaying(false);

    synth.speak(utter);
    setPlaying(true);
  };

  return (
    <div
      className="flex items-center gap-2 cursor-pointer select-none"
      onClick={handlePlay}
    >
      <svg
        className={`w-5 h-5 ${playing ? "text-green-600" : "text-gray-700"}`}
        fill="currentColor"
        viewBox="0 0 24 24"
      >
        {playing ? (
          <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
        ) : (
          <path d="M3 9v6h4l5 5V4L7 9H3z" />
        )}
      </svg>

      <div className="flex items-center gap-0.5 h-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={`w-0.5 rounded-full ${
              playing ? "voice-bar bg-green-600" : "bg-gray-500"
            }`}
            style={{
              height: `${6 + i * 3}px`,
              animationDelay: `${i * 0.1}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
