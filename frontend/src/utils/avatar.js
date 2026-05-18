/**
 * Default avatars match the Connections tab (Dicebear notionists, seeded per user).
 */
export function getAvatarUrl({ userId, name, avatarUrl } = {}) {
  if (avatarUrl?.trim()) {
    return avatarUrl.trim();
  }

  const seed = encodeURIComponent(String(userId || name || "user").trim());
  return `https://api.dicebear.com/7.x/notionists/svg?seed=${seed}&backgroundColor=b6e3f4,c0aede,ffd5dc,d1f4cc,ffe4b5`;
}
