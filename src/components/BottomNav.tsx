'use client'
import { usePathname } from 'next/navigation'
import Icone from './Icone'
import { useUtilisateur, useNonLus } from '@/lib/useCompte'

// Barre du bas en pilule flottante (téléphone) : icônes seules, libellés pour les lecteurs d'écran
export default function BottomNav() {
  const { user } = useUtilisateur()
  const { messages } = useNonLus(user?.id)
  const chemin = usePathname() || ''
  const liens = [
    { href: '/', icone: 'accueil', label: 'Accueil' },
    { href: '/search', icone: 'recherche', label: 'Recherche' },
    { href: '/sell', icone: 'plus', label: 'Vendre', principal: true },
    { href: '/messages', icone: 'message', label: 'Messages', badge: messages },
    { href: '/account', icone: 'utilisateur', label: user ? 'Mon compte' : 'Se connecter' },
  ]
  return (
    <nav className="mobile-only barre-bas" aria-label="Navigation">
      {liens.map(l => {
        const actif = l.href === '/' ? chemin === '/' : chemin.startsWith(l.href)
        return (
          <a key={l.href} href={l.href} className={'barre-bas-lien' + (actif && !l.principal ? ' actif' : '') + (l.principal ? ' principal' : '')}
            aria-current={actif ? 'page' : undefined} aria-label={l.label + (l.badge ? ', ' + l.badge + ' non lus' : '')}>
            {l.principal
              ? <span className="barre-bas-vendre"><Icone nom="plus" taille={24} epaisseur={2.4} /></span>
              : <Icone nom={l.icone} taille={23} epaisseur={actif ? 2.2 : 1.8} />}
            {l.badge ? <span className="pastille">{l.badge > 9 ? '9+' : l.badge}</span> : null}
          </a>
        )
      })}
    </nav>
  )
}
