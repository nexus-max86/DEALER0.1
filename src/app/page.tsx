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

const faqItems = [
  { q: 'Comment vendre sur DEALER ?', r: 'Crée ton compte gratuit, touche « Vendre », ajoute les photos de ton article, son prix et la quantité disponible, puis publie. Ça prend 2 minutes.' },
  { q: 'Est-ce que DEALER est gratuit ?', r: 'Oui pour les particuliers : créer un compte et publier jusqu’à 10 annonces sont gratuits. Les commerçants peuvent ouvrir une boutique en ligne avec l’abonnement Vendeur Pro.' },
  { q: 'Comment contacter un vendeur ?', r: 'Ouvre l’annonce, écris ton message et touche « Envoyer le message ». Le vendeur reçoit une notification et te répond dans ta messagerie DEALER. Si le vendeur a ajouté son numéro, WhatsApp est aussi proposé.' },
  { q: 'Comment savoir si un article est encore disponible ?', r: 'Chaque annonce indique « Disponible », « Réservé » ou « Vendu ». Ajoute l’article à tes favoris : tu reçois une alerte dès que sa disponibilité change.' },
  { q: 'Comment payer par mobile money ?', r: 'Sur l’annonce, touche « Payer par mobile money » : tu vois le numéro Airtel Money, M-Pesa, Orange Money ou Afrimoney du vendeur. Envoie l’argent, puis confirme ton paiement sur DEALER. Ta position GPS est enregistrée, et celle du vendeur quand il confirme la vente : en cas d’arnaque, l’équipe DEALER sait où chacun se trouvait.' },
  { q: 'Comment acheter sans risque ?', r: 'Paie par mobile money depuis l’annonce pour garder une trace, privilégie les vendeurs vérifiés et, si tu peux, vérifie l’article avant de payer dans un lieu public.' },
  { q: 'Comment installer DEALER sur mon téléphone ?', r: 'Sur Android, touche « Installer » quand DEALER te le propose, ou ouvre le menu ⋮ de Chrome puis « Installer l’application ». Sur iPhone, ouvre DEALER dans Safari, touche Partager puis « Sur l’écran d’accueil ». Le guide en images est sur la page « Installer l’appli » (dealer-0-1.vercel.app/installer).' },
  { q: 'Qui voit mon numéro ?', r: 'Ton numéro WhatsApp est facultatif. Si tu l’ajoutes, il est proposé sur tes annonces aux acheteurs qui préfèrent WhatsApp. Tu peux le retirer à tout moment dans « Mon compte ».' },
]

type Vendeur = { id: string; prenom: string | null; nom: string | null; avatar_url: string | null; pro_jusqua: string | null; verifie_jusqua: string | null; boutique_nom: string | null }

async function charger() {
  const db = clientServeur()
  const { data } = await db
    .from('produits')
    .select('id, titre, prix, categorie, marque, ville, images, statut, quantite, vendeur_id')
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
  // Vendeurs à suivre : boutiques et vérifiés d'abord, puis ceux qui ont une photo
  const rang = (v: Vendeur) => (badgesDe(v).pro ? 4 : 0) + (badgesDe(v).verifie ? 2 : 0) + (v.avatar_url ? 1 : 0)
  const aSuivre = [...vendeurs.values()].sort((x, y) => rang(y) - rang(x)).slice(0, 12)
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
                <span className="pilule pilule-sombre">Étudiants</span>
                <span className="pilule pilule-sombre">Mobile money</span>
              </div>
              <h1 className="titre-affiche">Vends ce qui<br />dort chez toi</h1>
              <p style={{ fontSize: 16, lineHeight: 1.55, maxWidth: 480, color: 'rgba(255,255,255,0.86)', margin: '14px 0 22px' }}>
                Un livre de cours, un téléphone, une paire de baskets : en ligne en 2 minutes, payé par mobile money.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href="/sell" className="bouton" style={{ background: 'white', color: 'var(--text)', borderRadius: 16, padding: '14px 22px' }}><Icone nom="plus" taille={18} epaisseur={2.4} /> Vendre un article</a>
                <a href="#annonces" className="bouton" style={{ background: 'rgba(255,255,255,0.12)', color: 'white', borderColor: 'rgba(255,255,255,0.3)', borderRadius: 16, padding: '14px 22px' }}>Voir les annonces</a>
              </div>
            </div>
            <p style={{ position: 'absolute', zIndex: 1, right: 16, top: 14, fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>{PHOTO_ACCUEIL.credit}</p>
          </section>

          {/* VENDEURS */}
          {aSuivre.length > 0 && (
            <section className="bloc">
              <div className="entete-section"><h2>Vendeurs <span>du moment</span></h2></div>
              <div className="defile" style={{ gap: 8 }}>
                {aSuivre.map(v => {
                  const b = badgesDe(v)
                  const lien = b.pro && v.boutique_nom ? '/boutique/' + v.id : '/profile/' + v.id
                  return (
                    <a key={v.id} href={lien} className="vendeur-rond">
                      <span className={'vendeur-rond-photo' + (b.pro ? ' boutique' : b.verifie ? ' verifie' : '')}>
                        <Avatar url={v.avatar_url} nom={v.prenom} taille={60} />
                        <span className="vendeur-rond-point" aria-hidden="true" />
                      </span>
                      <span className="vendeur-rond-nom">{nomVendeur(v)}</span>
                    </a>
                  )
                })}
              </div>
            </section>
          )}

          {/* CATEGORIES */}
          <section className="bloc">
            <div className="entete-section"><h2>Catégories</h2><a href="/search">Tout voir</a></div>
            <div className="defile">
              {CATEGORIES.filter(cat => cat.slug !== 'autre').map(cat => (
                <a key={cat.slug} href={'/category/' + cat.slug} className={'tuile-cat' + (cat.slug === 'livres' || cat.slug === 'fournitures' ? ' etudiant' : '')}>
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
                          <span className="pilule pilule-live">{statutDe(p.statut) === 'reserve' ? 'Réservé' : prixAffiche(p.prix)}</span>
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

          {/* COMMENT CA MARCHE */}
          <section className="bloc" style={{ paddingTop: 44 }}>
            <div className="entete-section"><h2>Vendre <span>en trois gestes</span></h2></div>
            <div className="etapes-num">
              {[
                { titre: 'Photographie', texte: 'À la lumière du jour, sous plusieurs angles. De vraies photos, prises par toi.' },
                { titre: 'Publie', texte: 'Titre, prix, quantité. L’annonce est en ligne tout de suite, sur l’accueil.' },
                { titre: 'Encaisse', texte: 'L’acheteur paie par mobile money, tu confirmes la vente. Sa position est enregistrée.' },
              ].map((e, i) => (
                <div key={e.titre}>
                  <b>0{i + 1}</b>
                  <h3>{e.titre}</h3>
                  <p>{e.texte}</p>
                </div>
              ))}
            </div>
          </section>

          {/* FAQ */}
          <section className="bloc" style={{ paddingTop: 44, paddingBottom: 48, maxWidth: 760 }}>
            <div className="entete-section"><h2>Questions <span>fréquentes</span></h2><a href="/faq">Toutes</a></div>
            <div style={{ borderTop: '1px solid var(--border)' }}>
              {faqItems.map(item => (
                <details key={item.q} className="faq-ligne">
                  <summary>{item.q}<span className="rond" aria-hidden="true"><Icone nom="plus" taille={16} epaisseur={2.2} /></span></summary>
                  <p>{item.r}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        {/* CTA */}
        <section style={{ background: 'var(--text)', padding: '56px 16px', color: 'white' }}>
          <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap' }}>
            <div>
              <p className="titre-affiche" style={{ fontSize: 'clamp(34px, 7vw, 56px)' }}>Une boutique ?<br /><span style={{ color: '#5DC8D1' }}>Ouvre-la ici.</span></p>
              <p style={{ color: 'rgba(255,255,255,0.75)', marginTop: 14, fontSize: 15.5, maxWidth: 460, lineHeight: 1.6 }}>Tu vends déjà ? Ta boutique en ligne, avec tes rayons, ta bannière et tes statistiques.</p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a href="/offres" className="bouton" style={{ background: 'white', color: 'var(--text)', borderRadius: 16 }}>Voir les formules</a>
              <a href="/auth?mode=inscription&next=/sell" className="bouton" style={{ border: '1.5px solid rgba(255,255,255,0.35)', color: 'white', borderRadius: 16 }}>Créer mon compte</a>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer style={{ background: '#001820', color: 'rgba(255,255,255,0.6)', padding: '48px 16px 24px' }}>
          <div className="container">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 32, marginBottom: 40 }}>
              <div>
                <p style={{ color: 'white', fontSize: 20, fontWeight: 800, marginBottom: 12 }}>DEALER</p>
                <p style={{ fontSize: 13, lineHeight: 1.7 }}>Acheter et vendre à Lubumbashi : particuliers, étudiants et boutiques.</p>
              </div>
              <div>
                <p style={{ color: 'white', fontWeight: 600, fontSize: 14, marginBottom: 12 }}>Navigation</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[['/', 'Accueil'], ['/sell', 'Vendre'], ['/search', 'Rechercher'], ['/account', 'Mon compte']].map(([h, l]) => (
                    <a key={h} href={h} style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{l}</a>
                  ))}
                </div>
              </div>
              <div>
                <p style={{ color: 'white', fontWeight: 600, fontSize: 14, marginBottom: 12 }}>Informations</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[['/installer', 'Installer l’appli'], ['/faq', 'FAQ'], ['/confidentialite', 'Confidentialité'], ['/rgpd', 'RGPD']].map(([h, l]) => (
                    <a key={h} href={h} style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{l}</a>
                  ))}
                </div>
              </div>
              <div>
                <p style={{ color: 'white', fontWeight: 600, fontSize: 14, marginBottom: 12 }}>Contact</p>
                <p style={{ fontSize: 13 }}>support@dealer-luba.com</p>
                <p style={{ fontSize: 13, marginTop: 6 }}>Réponse sous 24h · Lubumbashi, RDC</p>
              </div>
            </div>
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 20, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <p style={{ fontSize: 12 }}>© 2026 DEALER. Tous droits réservés.</p>
              <div style={{ display: 'flex', gap: 20, fontSize: 12 }}>
                <a href="/confidentialite" style={{ color: 'rgba(255,255,255,0.5)' }}>Confidentialité</a>
                <a href="/rgpd" style={{ color: 'rgba(255,255,255,0.5)' }}>RGPD</a>
                <a href="/faq" style={{ color: 'rgba(255,255,255,0.5)' }}>FAQ</a>
              </div>
            </div>
          </div>
        </footer>
      </main>
      <BottomNav />
    </>
  )
}
