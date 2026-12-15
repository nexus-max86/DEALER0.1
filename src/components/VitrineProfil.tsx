'use client'
import { useRef } from 'react'
import Avatar from './Avatar'
import Icone from './Icone'

export type AvisVitrine = { texte: string; auteur: string; avatar: string | null; note?: number | null }

// En-tête de profil : la photo du membre en fond, une carte translucide avec son nom en grand,
// ses chiffres, ses étiquettes, un carrousel de ses annonces et le dernier avis reçu.
export default function VitrineProfil({ photoFond, prenom, nom, pseudo, bio, chiffres, pilules, photos, avis, retour, boutonDroite, actions }: {
  photoFond: string | null
  prenom: string
  nom?: string | null
  pseudo: string
  bio?: string | null
  chiffres: { valeur: number | string; label: string }[]
  pilules: string[]
  photos: { id: string; image: string; titre: string }[]
  avis?: AvisVitrine | null
  retour?: string
  boutonDroite?: React.ReactNode
  actions?: React.ReactNode
}) {
  const carrousel = useRef<HTMLDivElement>(null)
  const defiler = (sens: number) => carrousel.current?.scrollBy({ left: sens * 208, behavior: 'smooth' })

  return (
    <section className="vitrine">
      {photoFond ? <img className="vitrine-fond" src={photoFond} alt="" /> : <span className="vitrine-fond-vide" />}

      <div className="vitrine-barre">
        {retour
          ? <a href={retour} className="rond rond-sombre" aria-label="Retour"><Icone nom="retour" taille={18} epaisseur={2.4} /></a>
          : <span style={{ width: 42 }} />}
        <span className="vitrine-pseudo">{pseudo}</span>
        {boutonDroite || <span style={{ width: 42 }} />}
      </div>

      <div className="vitrine-carte">
        <div className="vitrine-poignee" aria-hidden="true" />
        {actions && <div className="vitrine-actions">{actions}</div>}
        <h1 className="vitrine-nom" style={{ paddingRight: actions ? 96 : 0 }}>
          {prenom}{nom ? <><br />{nom}</> : null}
        </h1>
        <p className="vitrine-handle">{pseudo}</p>
        {bio && <p className="vitrine-bio">{bio}</p>}

        <div className="vitrine-chiffres">
          {chiffres.map(c => (
            <div key={c.label}><b>{typeof c.valeur === 'number' ? c.valeur.toLocaleString('fr-FR') : c.valeur}</b><span>{c.label}</span></div>
          ))}
        </div>

        {pilules.length > 0 && (
          <div className="rangee-pilules">
            {pilules.map(p => <span key={p} className="pilule pilule-sombre">{p}</span>)}
          </div>
        )}

        {photos.length > 0 && (
          <>
            <div className="vitrine-photos" ref={carrousel}>
              {photos.map(p => (
                <a key={p.id} href={'/product/' + p.id} title={p.titre}><img src={p.image} alt={p.titre} loading="lazy" /></a>
              ))}
            </div>
            {photos.length > 3 && (
              <div className="vitrine-fleches">
                <button type="button" className="rond" onClick={() => defiler(-1)} aria-label="Photos précédentes"><Icone nom="retour" taille={16} epaisseur={2.4} /></button>
                <button type="button" className="rond" onClick={() => defiler(1)} aria-label="Photos suivantes"><Icone nom="suite" taille={16} epaisseur={2.4} /></button>
              </div>
            )}
          </>
        )}

        {avis && (
          <div className="vitrine-avis">
            <Avatar url={avis.avatar} nom={avis.auteur} taille={52} />
            <div style={{ minWidth: 0 }}>
              <p>{avis.texte}</p>
              <p style={{ marginTop: 10, fontWeight: 700, color: 'white' }}>{avis.auteur}{avis.note ? <span style={{ fontWeight: 600, color: 'rgba(255,255,255,0.6)' }}> · {avis.note}/5</span> : null}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
