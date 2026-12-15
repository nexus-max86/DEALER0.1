'use client'
import { useState } from 'react'
import NotifBell from './NotifBell'
import Icone from './Icone'
import Avatar from './Avatar'
import { useUtilisateur, useNonLus, useProfilCourt } from '@/lib/useCompte'

function Pastille({ n }: { n: number }) {
  if (!n) return null
  return <span className="pastille">{n > 9 ? '9+' : n}</span>
}

export default function Header() {
  const [query, setQuery] = useState('')
  const { user } = useUtilisateur()
  const { messages } = useNonLus(user?.id)
  const profil = useProfilCourt(user?.id)

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    window.location.href = '/search?q=' + encodeURIComponent(query)
  }

  return (
    <header className="entete">
      <div className="container entete-ligne">
        <a href="/" className="logo" aria-label="DEALER, accueil">
          <span className="logo-marque" aria-hidden="true" />
          DEALER
        </a>
        <form onSubmit={handleSearch} role="search" className="entete-recherche desktop-only">
          <Icone nom="recherche" taille={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Un livre, un téléphone, une marque…" aria-label="Rechercher" />
        </form>
        <nav className="entete-nav" aria-label="Navigation principale">
          <a href="/messages" className="entete-lien desktop-only" title="Messages" aria-label={'Messages' + (messages ? ', ' + messages + ' non lus' : '')}>
            <Icone nom="message" /><Pastille n={messages} />
          </a>
          <a href="/favorites" className="entete-lien desktop-only" title="Favoris" aria-label="Favoris">
            <Icone nom="coeur" />
          </a>
          {user && <NotifBell userId={user.id} />}
          <a href="/parametres" className="entete-lien" title="Paramètres" aria-label="Paramètres">
            <Icone nom="reglages" />
          </a>
          <a href="/account" className="entete-avatar desktop-only" title={user ? 'Mon compte' : 'Se connecter'} aria-label={user ? 'Mon compte' : 'Se connecter'}>
            {user ? <Avatar url={profil?.avatar_url} nom={profil?.prenom || user.email} taille={42} /> : <Icone nom="utilisateur" />}
          </a>
          <a href="/sell" className="bouton bouton-principal desktop-only" style={{ padding: '10px 16px', borderRadius: 14 }}>
            <Icone nom="plus" taille={18} epaisseur={2.2} />
            Vendre
          </a>
        </nav>
      </div>
    </header>
  )
}
