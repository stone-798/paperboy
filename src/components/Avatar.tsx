import { Character, avatarColors } from "@/lib/characters";

interface AvatarProps {
  character: Character;
  className?: string;
}

/**
 * 角色头像：优先用真实图片，缺失时回退到首字+渐变色占位
 */
export default function Avatar({ character, className = "" }: AvatarProps) {
  if (character.avatar) {
    return (
      <img
        src={character.avatar}
        alt={character.name}
        className={`rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }
  const colors = avatarColors[character.id] || { from: "#ccc", to: "#999" };
  return (
    <div
      className={`rounded-full flex items-center justify-center text-white font-bold shrink-0 ${className}`}
      style={{
        background: `linear-gradient(135deg, ${colors.from}, ${colors.to})`,
      }}
    >
      {character.name.charAt(0)}
    </div>
  );
}
