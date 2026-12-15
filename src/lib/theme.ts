'use client'
// Thème de l'application : jour (par défaut), sombre, ou automatique (suit le téléphone)
export type Theme = 'jour' | 'sombre' | 'auto'
const CLE = 'dealer-theme'

export function themeEnregistre(): Theme {
  try {
    const t = localStorage.getItem(CLE)
    return t === 'sombre' || t === 'auto' ? t : 'jour'
  } catch { return 'jour' }
}

export function appliquerTheme(t: Theme) {
  try { localStorage.setItem(CLE, t) } catch { /* stockage indisponible : le choix vaut pour cette visite */ }
  const sombre = t === 'sombre' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  if (sombre) document.documentElement.setAttribute('data-theme', 'sombre')
  else document.documentElement.removeAttribute('data-theme')
}
