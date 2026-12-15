import type { Metadata } from 'next'
import Header from '@/components/Header'
import BottomNav from '@/components/BottomNav'
import CarteProduit, { type ProduitResume } from '@/components/CarteProduit'
import { clientServeur } from '@/lib/serveur'
import Icone from '@/components/Icone'
import Publicite from '@/components/Publicite'
import Avatar from '@/components/Avatar'
import { CATEGORIES, PHOTO_ACCUEIL, PHOTOS_ETAPES, photo, badgesDe, categorie, nomCourt, prixAffiche, statutDe } from '@/lib/catalogue'

export const metadata: Metadata = {
  title: 'Accueil · Achète et vends à Lubumbashi',
  description: 'Publie ton article en 2 minutes avec tes photos. Les acheteurs de Lubumbashi t’écrivent sur DEALER.',
}

// Les nouvelles annonces apparaissent immédiatement
export const dynamic = 'force-dynamic'

type Vendeur = { id: string; prenom: string | null; nom: string | null; avatar_url: string | null; pro_jusqua: string | null; verifie_jusqua: string | null; boutique_nom: string | null }

async function charger() {
  const db = clientServeur()
  const { data } = await db
    .from('produits')
    .select('id, titre, prix, devise, categorie, marque, ville, images, statut, quantite, vendeur_id')
    .in('statut', ['actif', 'reserve'])
    .order('created_at', { ascending: false })
    .limit(40)
  const produits = (data as (ProduitResume & { vendeur_id: string | null })[]) || []
  const ids = [...new Set(produits.map(p => p.vendeur_id).filter(Boolean))] as string[]
  const { data: profils } = ids.length
    ? await db.from('profiles').select('id, prenom, nom, avatar_url, pro_jusqua, verifie_jusqua, boutique_nom').in('id', ids)
    : { data: [] }
  const vendeurs = new Map(((profils as Vendeur[]) || []).map(v => [v.id, v]))
  return { produits, vendeurs }
}

function nomVendeur(v: Vendeur | undefined) {
  if (!v) return 'Vendeur'
  return badgesDe(v).pro && v.boutique_nom ? v.boutique_nom : nomCourt(v)
}

export default async function Home() {
  const { produits, vendeurs } = await charger()
  const avecPhoto = produits.filter(p => p.images && p.images.length > 0)
  const aLaUne = avecPhoto.slice(0, 8)
  const dernieres = produits.slice(0, 12)
  const nbAnnonces = (id: string) => produits.filter(p => p.vendeur_id === id).length

  return (
    <>
      <Header />
      <main>
        <div className="container">

          {/* ACCUEIL */}
          <section className="accueil-hero">
            <img src={photo(PHOTO_ACCUEIL.id, 1800)} alt="Un marché animé, avec des vendeurs et des acheteurs" fetchPriority="high" />
            <div className="accueil-hero-contenu">
              <div className="rangee-pilules" style={{ marginBottom: 14 }}>
                <span className="pilule pilule-live">Lubumbashi</span>
              </div>
              <h1 className="titre-affiche" style={{ fontSize: 'clamp(30px, 8.2vw, 60px)' }}>Achète et vends<br />près de chez toi</h1>
              <p style={{ fontSize: 16, lineHeight: 1.55, maxWidth: 480, color: 'rgba(255,255,255,0.86)', margin: '14px 0 22px' }}>
                Publie ton article en 2 minutes avec tes photos. Les acheteurs t’écrivent sur DEALER et peuvent te payer par mobile money.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href="/sell" className="bouton" style={{ background: 'var(--white)', color: 'var(--text)', borderRadius: 16, padding: '14px 22px' }}><Icone nom="plus" taille={18} epaisseur={2.4} /> Vendre un article</a>
                <a href="#annonces" className="bouton" style={{ background: 'rgba(255,255,255,0.12)', color: 'white', borderColor: 'rgba(255,255,255,0.3)', borderRadius: 16, padding: '14px 22px' }}>Voir les annonces</a>
              </div>
            </div>
            <p style={{ position: 'absolute', zIndex: 1, right: 16, top: 14, fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>{PHOTO_ACCUEIL.credit}</p>
          </section>

          {/* CATEGORIES */}
          <section className="bloc">
            <div className="entete-section"><h2>Catégories</h2><a href="/search">Tout voir</a></div>
            <div className="defile">
              {CATEGORIES.filter(cat => cat.slug !== 'autre').map(cat => (
                <a key={cat.slug} href={'/category/' + cat.slug} className="tuile-cat">
                  <img src={photo(cat.photo, 320, 420)} alt="" loading="lazy" />
                  <span>{cat.label}</span>
                </a>
              ))}
            </div>
          </section>

          {/* A LA UNE */}
          {aLaUne.length > 0 && (
            <section className="bloc">
              <div className="entete-section"><h2>À la une <span>cette semaine</span></h2></div>
              <div className="defile" style={{ gap: 14, paddingBottom: 12 }}>
                {aLaUne.map(p => {
                  const v = p.vendeur_id ? vendeurs.get(p.vendeur_id) : undefined
                  const c = categorie(p.categorie)
                  return (
                    <a key={p.id} href={'/product/' + p.id} className="une">
                      <img className="une-photo" src={p.images![0]} alt="" loading="lazy" />
                      <span className="une-haut">
                        <Avatar url={v?.avatar_url} nom={v?.prenom} taille={30} />
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span className="une-haut-nom" style={{ display: 'block' }}>{nomVendeur(v)}</span>
                          <span className="une-haut-sous">{v ? nbAnnonces(v.id) + ' annonce' + (nbAnnonces(v.id) > 1 ? 's' : '') : c?.label}</span>
                        </span>
                        {v && badgesDe(v).verifie && <span className="pilule" style={{ padding: '3px 8px', fontSize: 11, background: 'rgba(255,255,255,0.9)' }}>Vérifié</span>}
                      </span>
                      <span className="une-bas">
                        <span className="titre-affiche une-titre">{p.titre}</span>
                        <span className="une-meta">
                          <span className="pilule pilule-live">{statutDe(p.statut) === 'reserve' ? 'Réservé' : prixAffiche(p.prix, p.devise)}</span>
                          <span>{c?.label || 'Annonce'}</span>
                        </span>
                      </span>
                    </a>
                  )
                })}
              </div>
            </section>
          )}

          <section id="annonces" className="bloc" style={{ scrollMarginTop: 80 }}>
            <Publicite marge={22} />
            <div className="entete-section"><h2>Dernières <span>annonces</span></h2>{dernieres.length > 0 && <a href="/search">Tout voir</a>}</div>

            {dernieres.length === 0 ? (
              <div className="carte" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', overflow: 'hidden', borderRadius: 24 }}>
                <img src={photo(PHOTOS_ETAPES.photographier, 800, 500)} alt="Une personne photographie un article avec son téléphone" style={{ width: '100%', height: '100%', minHeight: 200, objectFit: 'cover' }} />
                <div style={{ padding: 28, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Les premières annonces arrivent</p>
                  <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 20 }}>Tu as un article à vendre ? Prends-le en photo et publie-le : il apparaîtra ici tout de suite.</p>
                  <a href="/sell" className="bouton bouton-principal" style={{ alignSelf: 'flex-start' }}>Publier une annonce</a>
                </div>
              </div>
            ) : (
              <div className="grille-annonces">
                {dernieres.map(p => <CarteProduit key={p.id} p={p} />)}
              </div>
            )}
          </section>

        </div>
      </main>
      <BottomNav />
    </>
  )
}
