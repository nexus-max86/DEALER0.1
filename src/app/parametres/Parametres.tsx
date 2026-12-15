'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useUtilisateur } from '@/lib/useCompte'
import { appliquerTheme, themeEnregistre, type Theme } from '@/lib/theme'
import Icone, { type NomIcone } from '@/components/Icone'

const THEMES: { val: Theme; label: string; icone: NomIcone }[] = [
  { val: 'jour', label: 'Jour', icone: 'soleil' },
  { val: 'sombre', label: 'Sombre', icone: 'lune' },
  { val: 'auto', label: 'Auto', icone: 'ecran' },
]

type Lien = { href: string; label: string; icone: NomIcone; aide?: string }

function Liste({ titre, liens }: { titre: string; liens: Lien[] }) {
  return (
    <section style={{ marginTop: 26 }}>
      <h2 className="etiquette-champ" style={{ marginBottom: 10 }}>{titre}</h2>
      <div className="carte" style={{ borderRadius: 20, padding: 0, overflow: 'hidden' }}>
        {liens.map((l, i) => (
          <a key={l.href} href={l.href} className="reglage-ligne" style={i ? { borderTop: '1px solid var(--border)' } : undefined}>
            <span className="reglage-icone"><Icone nom={l.icone} taille={19} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 700 }}>{l.label}</span>
              {l.aide && <span style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)' }}>{l.aide}</span>}
            </span>
            <Icone nom="suite" taille={18} style={{ color: 'var(--text-secondary)' }} />
          </a>
        ))}
      </div>
    </section>
  )
}

export default function Parametres() {
  const { user, pret } = useUtilisateur()
  const [theme, setTheme] = useState<Theme>('jour')
  useEffect(() => { setTheme(themeEnregistre()) }, []) // eslint-disable-line react-hooks/set-state-in-effect -- lecture du stockage local après le montage

  function choisir(t: Theme) { setTheme(t); appliquerTheme(t) }

  async function deconnecter() {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  return (
    <>
      <h1 className="titre-affiche" style={{ fontSize: 'clamp(32px, 7vw, 44px)' }}>Paramètres</h1>

      <section style={{ marginTop: 22 }}>
        <h2 className="etiquette-champ" style={{ marginBottom: 10 }}>Apparence</h2>
        <div className="carte" style={{ borderRadius: 20, padding: 8, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }} role="radiogroup" aria-label="Thème">
          {THEMES.map(t => (
            <button key={t.val} type="button" role="radio" aria-checked={theme === t.val} onClick={() => choisir(t.val)} className="theme-choix">
              <Icone nom={t.icone} taille={20} />
              {t.label}
            </button>
          ))}
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>« Auto » suit le réglage jour / nuit de ton téléphone.</p>
      </section>

      {pret && user ? (
        <Liste titre="Mon compte" liens={[
          { href: '/account', label: 'Mon compte', icone: 'utilisateur', aide: 'Ma vitrine, mes annonces, mes statistiques' },
          { href: '/account#profil', label: 'Modifier mon profil', icone: 'crayon', aide: 'Nom, photo, téléphone, ville' },
          { href: '/account#mobile-money', label: 'Mes numéros mobile money', icone: 'portefeuille' },
          { href: '/commandes', label: 'Achats et ventes', icone: 'boite' },
          { href: '/offres', label: 'Abonnements', icone: 'etoile', aide: 'Boutique et Vendeur vérifié' },
          { href: '/favorites', label: 'Mes favoris', icone: 'coeur' },
        ]} />
      ) : pret && (
        <Liste titre="Mon compte" liens={[{ href: '/auth', label: 'Se connecter ou créer un compte', icone: 'utilisateur' }, { href: '/offres', label: 'Abonnements', icone: 'etoile' }]} />
      )}

      <Liste titre="Aide et informations" liens={[
        { href: '/installer', label: 'Installer l’application', icone: 'installer' },
        { href: '/faq', label: 'Questions fréquentes', icone: 'message' },
        { href: '/confidentialite', label: 'Confidentialité', icone: 'bouclier' },
        { href: 'mailto:support@dealer-luba.com', label: 'Contacter le support', icone: 'envoyer', aide: 'support@dealer-luba.com' },
      ]} />

      {user && (
        <button type="button" onClick={deconnecter} className="bouton bouton-large" style={{ marginTop: 26, width: '100%', borderRadius: 16, color: 'var(--danger)', border: '1px solid var(--border)', background: 'var(--white)' }}>
          <Icone nom="sortie" taille={18} /> Se déconnecter
        </button>
      )}
    </>
  )
}
