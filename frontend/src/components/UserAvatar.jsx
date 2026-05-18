import { getAvatarUrl } from "../utils/avatar";

export default function UserAvatar({
  userId,
  name,
  avatarUrl,
  size = 40,
  className = "",
}) {
  const src = getAvatarUrl({ userId, name, avatarUrl });

  return (
    <img
      src={src}
      alt={name ? `${name}'s profile photo` : "Profile photo"}
      width={size}
      height={size}
      className={className}
      loading="lazy"
    />
  );
}
