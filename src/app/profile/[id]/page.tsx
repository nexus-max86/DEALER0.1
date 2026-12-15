import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import Header from '@/components/Header'
import BottomNav from '@/components/BottomNav'
import Icone from '@/components/Icone'
import VitrineProfil from '@/components/VitrineProfil'
import CarteProduit, { type ProduitResume } from '@/components/CarteProduit'
import { clientServeur } from '@/lib/serveur'
import { badgesDe, categorie, nomCourt, numeroWhatsApp, pseudoDe } from '@/lib/catalogue'

type Props = { params: Promise<{ id: string }> }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function charger(id: string) {
  if (!UUID.test(id)) return null
  const db = clientServeur()
  const { data: profil } = await db.from('profiles').select('id, prenom, nom, ville, bio, avatar_url, telephone, created_at, pro_jusqua, verifie_jusqua, boutique_nom').eq('id', id).maybeSingle()
  if (!profil) return null
  const [{ data: annonces }, { data: avis, count }] = await Promise.all([
    db.from('produits')
      .select('id, titre, prix, devise, categorie, marque, ville, images, statut, quantite, vendus')
      .eq('vendeur_id', id).neq('statut', 'suspendu').order('created_at', { ascending: false }).limit(60),
    db.from('avis').select('note, commentaire, auteur_id', { count: 'exact' }).eq('vendeur_id', id).not('commentaire', 'is', null)
      .order('created_at', { ascending: false }).limit(1),
  ])
  const a0 = avis?.[0]
  const { data: auteur } = a0?.auteur_id ? await db.from('profiles').select('prenom, nom, avatar_url').eq('id', a0.auteur_id).maybeSingle() : { data: null }
  return {
    profil,
    annonces: (annonces || []) as (ProduitResume & { vendus?: number | null })[],
    nbAvis: count || 0,
    avis: a0?.commentaire ? { texte: a0.commentaire as string, note: a0.note as number | null, auteur: [auteur?.prenom, auteur?.nom].filter(Boolean).join(' ') || 'Un acheteur', avatar: auteur?.avatar_url || null } : null,
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const d = await charger(id)
  if (!d) return { title: 'Profil introuvable' }
  return { title: nomCourt(d.profil) + ', vendeur à ' + (d.profil.ville || 'Lubumbashi'), description: d.profil.bio || undefined }
}

export default async function ProfilPublic({ params }: Props) {
  const { id } = await params
  const d = await charger(id)
  if (!d) notFound()
  const { profil, annonces, avis, nbAvis } = d
  const b = badgesDe(profil)
  // Les commerçants abonnés ont une vraie boutique en ligne
  if (b.pro && profil.boutique_nom) redirect('/boutique/' + profil.id)

  const enVente = annonces.filter(a => a.statut === 'actif' || a.statut === 'reserve')
  const ventes = annonces.reduce((t, a) => t + (a.vendus || 0) + (a.statut === 'vendu' && !a.vendus ? 1 : 0), 0)
  const numero = numeroWhatsApp(profil.telephone)
  const categories = [...new Set(annonces.map(a => categorie(a.categorie)?.label).filter(Boolean))].slice(0, 3) as string[]

  return (
    <>
      <Header />
      <main style={{ background: 'var(--surface)', minHeight: '100vh', padding: '16px 12px 110px' }}>
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <VitrineProfil
            photoFond={profil.avatar_url || enVente.find(a => a.images?.[0])?.images?.[0] || null}
            prenom={profil.prenom || 'Membre'}
            nom={profil.nom ? String(profil.nom)[0].toUpperCase() + '.' : null}
            pseudo={pseudoDe({ prenom: profil.prenom, nom: profil.nom ? String(profil.nom)[0] : null })}
            bio={profil.bio}
            chiffres={[
              { valeur: enVente.length, label: 'En vente' },
              { valeur: ventes, label: 'Vendus' },
              { valeur: nbAvis, label: 'Avis' },
            ]}
            pilules={[profil.ville || 'Lubumbashi', ...(b.verifie ? ['Vérifié'] : []), ...categories, ...(profil.created_at ? ['Depuis ' + new Date(profil.created_at).getFullYear()] : [])]}
            photos={enVente.filter(a => a.images?.[0]).slice(0, 12).map(a => ({ id: a.id, image: a.images![0], titre: a.titre }))}
            avis={avis}
            retour="/"
            boutonDroite={<a href={'/messages/' + profil.id} className="bouton-noir" style={{ background: 'var(--white)', color: 'var(--text)' }}><Icone nom="message" taille={16} /> Écrire</a>}
            actions={numero ? <a href={'https://wa.me/' + numero} target="_blank" rel="noopener noreferrer" className="rond" aria-label="WhatsApp" style={{ border: 'none' }}><Icone nom="whatsapp" taille={18} /></a> : undefined}
          />

          <div className="entete-section" style={{ marginTop: 26 }}><h2>Ses annonces <span>{enVente.length}</span></h2><a href={'/avis/' + profil.id}>Donner un avis</a></div>
          {enVente.length === 0 ? (
            <div className="carte" style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)', borderRadius: 22 }}>
              {profil.prenom || 'Ce membre'} n’a pas d’annonce en vente pour le moment.
            </div>
          ) : (
            <div className="grille-annonces">
              {enVente.map(a => <CarteProduit key={a.id} p={a} />)}
            </div>
          )}
        </div>
      </main>
      <BottomNav />
    </>
  )
}
