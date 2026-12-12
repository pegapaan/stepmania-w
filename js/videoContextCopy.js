// Explain AVI playback limits without relying on a site-specific publish URL.

export function isLikelyLocalOrNonIsolatedHost() {
  if (typeof window === 'undefined' || !window.location) return false;
  const { hostname, protocol } = window.location;
  return (
    protocol === 'file:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === ''
  );
}

/**
 * @param {'preloadOverlay' | 'ingameStatus'} use
 * @returns {string}
 */
export function videoContextStatusMessage(use) {
  const local = isLikelyLocalOrNonIsolatedHost();
  if (use === 'preloadOverlay') {
    if (local) {
      return '🎬 Los vídeos AVI requieren un sitio publicado con aislamiento entre orígenes. La canción puede jugarse sin vídeo.';
    }
    if (typeof globalThis !== 'undefined' && globalThis.crossOriginIsolated === false) {
      return '🎬 Este sitio no tiene aislamiento entre orígenes; la canción puede jugarse sin vídeo.';
    }
    return '🎬 Este navegador no puede reproducir vídeos AVI. La canción puede jugarse sin vídeo.';
  }
  if (use === 'ingameStatus') {
    return local
      ? '🎬 Los vídeos AVI no están disponibles en esta vista local.'
      : '🎬 El vídeo AVI no está disponible en este navegador.';
  }
  return '';
}
