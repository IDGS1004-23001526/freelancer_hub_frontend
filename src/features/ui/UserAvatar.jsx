import React, { useState } from 'react';
import { resolveAvatarUrl, getAvatarInitials } from '../../utils/avatar.js';

/**
 * Avatar de usuario: muestra la foto si existe y carga; si no hay foto o falla,
 * muestra las iniciales del nombre sobre el color de la marca (sin fotos de stock).
 */
export default function UserAvatar({ src, name, alt, className = 'w-10 h-10', textClassName = 'text-sm' }) {
  const url = resolveAvatarUrl(src);
  const [failedUrl, setFailedUrl] = useState(null);
  const label = alt || name || 'Avatar';

  if (url && failedUrl !== url) {
    return (
      <img
        src={url}
        alt={label}
        className={`${className} rounded-full object-cover`}
        onError={() => setFailedUrl(url)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={label}
      className={`${className} rounded-full bg-[#8C2C45] text-white font-extrabold flex items-center justify-center select-none ${textClassName}`}
    >
      {getAvatarInitials(name)}
    </div>
  );
}
