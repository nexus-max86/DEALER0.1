import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import Header from '@/components/Header'
import BottomNav from '@/components/BottomNav'
import Avatar from '@/components/Avatar'
import Icone from '@/components/Icone'
import BadgesVendeur from '@/components/BadgesVendeur'
import CarteProduit, { type ProduitResume } from '@/components/CarteProduit'
import { clientServeur } from '@/lib/serveur'
import { CATEGORIES, SITE_URL, badgesDe, categorie, numeroWhatsApp } from '@/lib/catalogue'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ rayon?: string }> }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Boutique = {
  id: string; prenom: string | null; ville: string | null; bio: string | null; avatar_url: string | null; telephone: string | null
  created_at: string | null; pro_jusqua: string | null; verifie_jusqua: string | null; boutique_nom: string | null
  boutique_description?: string | null; boutique_banniere?: string | null
}

async function charger(id: string) {
  if (!UUID.test(id)) return null
  const db = clientServeur()
  const { data } = await db.from('profiles').select('id, prenom, ville, bio, avatar_url, telephone, created_at, pro_jusqua, verifie_jusqua, boutique_nom').eq('id', id).maybeSingle()
  if (!data) return null
  let boutique = data as Boutique
  // Description et bannière : colonnes ajoutées en décembre 2026
  const extra = await db.from('profiles').select('boutique_description, boutique_banniere').eq('id', id).maybeSingle()
  if (!extra.error && extra.data) boutique = { ...boutique, ...extra.data }
  const { data: annonces } = await db.from('produits')
    .select('id, titre, prix, categorie, marque, ville, images, statut, quantite, vendus')
    .eq('vendeur_id', id).in('statut', ['actif', 'reserve']).order('created_at', { ascending: false }).limit(120)
  return { boutique, annonces: (annonces || []) as (ProduitResume & { vendus?: number | null })[] }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const d = await charger(id)
  if (!d || !d.boutique.boutique_nom) return { title: 'Boutique introuvable' }
  const b = d.boutique
  return {
    title: b.boutique_nom + ', boutique à ' + (b.ville || 'Lubumbashi'),
    description: (b.boutique_description || b.bio || 'Boutique en ligne sur DEALER') .slice(0, 160),
    openGraph: { title: b.boutique_nom!, url: SITE_URL + '/boutique/' + b.id, images: b.boutique_banniere ? [b.boutique_banniere] : undefined },
  }
}

export default async function PageBoutique({ params, searchParams }: Props) {
  const { id } = await params
  const { rayon } = await searchParams
  const d = await charger(id)
  if (!d) notFound()
  const { boutique: b, annonces } = d
  // Sans abonnement actif ou sans nom de boutique : profil classique
  if (!badgesDe(b).pro || !b.boutique_nom) redirect('/profile/' + id)

  // Rayons : les catégories où la boutique a des articles, dans l'ordre du site
  const rayons = CATEGORIES.filter(c => annonces.some(a => a.categorie === c.slug))
    .map(c => ({ ...c, n: annonces.filter(a => a.categorie === c.slug).length }))
  const rayonActif = rayon && rayons.some(r => r.slug === rayon) ? rayon : null
  const visibles = rayonActif ? annonces.filter(a => a.categorie === rayonActif) : annonces
  const ventes = annonces.reduce((t, a) => t + (a.vendus || 0), 0)
  const numero = numeroWhatsApp(b.telephone)
  const banniere = b.boutique_banniere || annonces.find(a => a.images?.[0])?.images?.[0] || null

  return (
    <>
      <Header />
      <main style={{ background: 'var(--background)', minHeight: '100vh', paddingBottom: 110 }}>
        <div className="boutique-banniere">
          {banniere && <img src={banniere} alt="" />}
        </div>
        <div className="container">
          <div className="boutique-tete">
            <div className="boutique-logo"><Avatar url={b.avatar_url} nom={b.boutique_nom} taille={100} /></div>
            <div style={{ flex: 1, minWidth: 220, paddingBottom: 4 }}>
              <p className="surtitre" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--cuivre)' }}><Icone nom="boutique" taille={15} /> Boutique</p>
              <h1 style={{ fontSize: 'clamp(30px, 6vw, 44px)', fontWeight: 800, lineHeight: 1.02 }}>{b.boutique_nom}</h1>
            </div>
            <div style={{ display: 'flex', gap: 8, paddingBottom: 4 }}>
              <a href={'/messages/' + b.id} className="bouton bouton-principal" style={{ borderRadius: 14 }}><Icone nom="message" taille={18} /> Écrire</a>
              {numero && <a href={'https://wa.me/' + numero} target="_blank" rel="noopener noreferrer" className="rond" aria-label="WhatsApp"><Icone nom="whatsapp" taille={19} /></a>}
            </div>
          </div>

          <div className="rangee-pilules" style={{ marginTop: 16 }}>
            <BadgesVendeur profil={b} />
            <span className="pilule"><Icone nom="lieu" taille={14} /> {b.ville || 'Lubumbashi'}</span>
            <span className="pilule">{annonces.length} article{annonces.length > 1 ? 's' : ''}</span>
            {ventes > 0 && <span className="pilule">{ventes} vendu{ventes > 1 ? 's' : ''}</span>}
            {b.created_at && <span className="pilule">Depuis {new Date(b.created_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</span>}
          </div>
          {(b.boutique_description || b.bio) && (
            <p style={{ fontSize: 15.5, lineHeight: 1.65, marginTop: 14, maxWidth: 720, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{b.boutique_description || b.bio}</p>
          )}

          <nav className="rayons" aria-label="Rayons de la boutique" style={{ marginTop: 26, marginBottom: 18 }}>
            <a href={'/boutique/' + b.id} className={'pilule' + (!rayonActif ? ' pilule-active' : '')} aria-current={!rayonActif ? 'page' : undefined}>Tout · {annonces.length}</a>
            {rayons.map(r => (
              <a key={r.slug} href={'/boutique/' + b.id + '?rayon=' + r.slug} className={'pilule' + (rayonActif === r.slug ? ' pilule-active' : '')} aria-current={rayonActif === r.slug ? 'page' : undefined}>
                {r.label} · {r.n}
              </a>
            ))}
          </nav>

          {visibles.length === 0 ? (
            <div className="carte" style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)', borderRadius: 22 }}>
              La boutique n’a pas d’article en vente pour le moment.
            </div>
          ) : rayonActif ? (
            <div className="grille-annonces">{visibles.map(a => <CarteProduit key={a.id} p={a} />)}</div>
          ) : (
            // Vue « Tout » : un rayon après l'autre, comme dans un vrai magasin
            rayons.map(r => (
              <section key={r.slug} style={{ marginBottom: 30 }}>
                <div className="entete-section"><h2>{r.label} <span>{r.n}</span></h2>{r.n > 4 && <a href={'/boutique/' + b.id + '?rayon=' + r.slug}>Tout le rayon</a>}</div>
                <div className="grille-annonces">
                  {annonces.filter(a => a.categorie === r.slug).slice(0, 8).map(a => <CarteProduit key={a.id} p={a} />)}
                </div>
              </section>
            )).concat(annonces.some(a => !categorie(a.categorie)) ? [
              <section key="autres" style={{ marginBottom: 30 }}>
                <div className="entete-section"><h2>Autres <span>articles</span></h2></div>
                <div className="grille-annonces">{annonces.filter(a => !categorie(a.categorie)).map(a => <CarteProduit key={a.id} p={a} />)}</div>
              </section>,
            ] : [])
          )}
        </div>
      </main>
      <BottomNav />
    </>
  )
}
