import React from 'react';

interface AvatarProps {
  user: { username: string; avatarUrl?: string | null };
  size?: number;
  className?: string;
}

/** Profile picture with a plain initial fallback. */
export const Avatar: React.FC<AvatarProps> = ({ user, size = 32, className = '' }) => {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        style={style}
        className={`rounded-full object-cover shrink-0 bg-raised ${className}`}
      />
    );
  }
  return (
    <span
      style={style}
      className={`rounded-full shrink-0 bg-accent-soft text-accent font-semibold flex items-center justify-center uppercase ${className}`}
    >
      {user.username?.[0] || '?'}
    </span>
  );
};

export default Avatar;
