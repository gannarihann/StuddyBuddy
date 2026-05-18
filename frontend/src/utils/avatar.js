const AVATAR_BACKGROUND = "b6e3f4,c0aede,ffd5dc,d1f4cc,ffe4b5";

export function avatarFor(seed = "student") {
  const normalized = String(seed || "student").trim() || "student";

  return `https://api.dicebear.com/7.x/notionists/svg?seed=${encodeURIComponent(normalized)}&backgroundColor=${AVATAR_BACKGROUND}`;
}
