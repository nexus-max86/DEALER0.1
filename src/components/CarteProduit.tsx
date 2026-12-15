import { categorie, prixAffiche, statutDe, STATUTS } from '@/lib/catalogue'
import Icone from './Icone'

export type ProduitResume = {
  id: string
  titre: string
  prix: number | string
  devise?: string | null
  categorie: string | null
  marque?: string | null
  ville?: string | null
  images?: string[] | null
  statut?: string | null
  quantite?: number | null
}

// Carte d'annonce utilisée sur l'accueil, les catégories, la recherche, les favoris, les profils et les boutiques
export default function CarteProduit({ p }: { p: ProduitResume }) {
  const c = categorie(p.categorie)
  const statut = statutDe(p.statut)
  const s = STATUTS[statut]
  const suspendue = statut === 'suspendu'
  const contenu = (
    <>
      <div className="annonce-photo">
        {p.images && p.images.length > 0
          ? <img src={p.images[0]} alt={p.titre} loading="lazy" style={{ filter: statut === 'vendu' || suspendue ? 'grayscale(0.6)' : undefined }} />
          : <Icone nom="boite" taille={44} style={{ color: 'var(--text-secondary)' }} />}
        {statut !== 'actif' && <span className="annonce-etat" style={{ background: s.fond, color: s.couleur }}>{s.label}</span>}
        <span className="annonce-prix">{prixAffiche(p.prix, p.devise)}</span>
      </div>
      <p className="annonce-titre">{p.titre}</p>
      <p className="annonce-meta">{[c?.label, p.marque, p.ville].filter(Boolean).join(' · ')}</p>
    </>
  )
  // Une annonce suspendue par l'admin (visible seulement dans les favoris) n'ouvre plus de page
  if (suspendue) return <div className="annonce" style={{ opacity: 0.7 }}>{contenu}</div>
  return <a href={'/product/' + p.id} className="annonce">{contenu}</a>
}
