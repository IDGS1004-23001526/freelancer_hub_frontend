const DEFAULT_API_BASE: string = import.meta.env.VITE_API_URL || 'https://api.freelancerhub.org/api';
const API_ORIGIN = DEFAULT_API_BASE.replace(/\/api\/?$/, '');

/** Sin foto: la UI muestra iniciales (UserAvatar). */
export const DEFAULT_AVATAR: string | null = null;

export function resolveAvatarUrl(url?: string | null): string | null {
  if (!url) return null;
  // Valor heredado de la foto de muestra: se trata como "sin foto"
  if (url === '/avatar-sample.jpg') return null;
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/uploads/')) return `${API_ORIGIN}${url}`;
  if (url.startsWith('uploads/')) return `${API_ORIGIN}/${url}`;
  if (url.startsWith('/')) return `${API_ORIGIN}${url}`;
  return `${API_ORIGIN}/${url}`;
}

export function getAvatarInitials(name?: string | null): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'U';
}
