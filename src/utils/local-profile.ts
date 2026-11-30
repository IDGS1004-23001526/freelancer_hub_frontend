/**
 * Caché local del perfil, separado por usuario.
 * Antes se usaba una sola clave ('fh_local_profile') para cualquier cuenta: al cambiar de
 * sesión en el mismo navegador, la nueva cuenta veía la foto y datos de la anterior.
 */
export const LEGACY_LOCAL_PROFILE_KEY = 'fh_local_profile';

export function localProfileKey(): string {
  try {
    const id = JSON.parse(localStorage.getItem('fh_user') || 'null')?.id;
    return id ? `${LEGACY_LOCAL_PROFILE_KEY}:${id}` : `${LEGACY_LOCAL_PROFILE_KEY}:anon`;
  } catch {
    return `${LEGACY_LOCAL_PROFILE_KEY}:anon`;
  }
}

/** Avisa a la barra superior que cambió la foto de perfil del usuario actual. */
export const AVATAR_UPDATED_EVENT = 'fh:avatar-updated';
