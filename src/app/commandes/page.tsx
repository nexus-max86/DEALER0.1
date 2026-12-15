'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useUtilisateur } from '@/lib/useCompte'
import { OPERATEURS, dateLongue, lienCarte, nomCourt, prixAffiche } from '@/lib/catalogue'
import { demanderPosition } from '@/lib/mobileMoney'
import Header from '@/components/Header'
import BottomNav from '@/components/BottomNav'
import Avatar from '@/components/Avatar'
import Icone from '@/components/Icone'

type Commande = {
  id: string; reference: string; produit_id: string; acheteur_id: string; vendeur_id: string; quantite: number; montant: number; devise?: string | null
  operateur: string; numero_payeur: string; transaction_id: string | null; statut: 'payee' | 'confirmee' | 'refusee'
  acheteur_lat: number; acheteur_lng: number; acheteur_precision: number | null
  vendeur_lat: number | null; vendeur_lng: number | null; vendeur_precision: number | null
  created_at: string; confirmee_le: string | null
}
type Produit = { id: string; titre: string; images: string[] | null }
type Membre = { id: string; prenom: string | null; nom: string | null; avatar_url: string | null }

const STATUT = {
  payee: { label: 'À confirmer', fond: '#FEF3C7', couleur: '#92400E' },
  confirmee: { label: 'Vente confirmée', fond: '#DCFCE7', couleur: '#166534' },
  refusee: { label: 'Paiement non reçu', fond: '#FEE2E2', couleur: '#991B1B' },
} as const

export default function Commandes() {
  const { user, pret } = useUtilisateur()
  const [vue, setVue] = useState<'achats' | 'ventes'>('ventes')
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [produits, setProduits] = useState<Map<string, Produit>>(new Map())
  const [membres, setMembres] = useState<Map<string, Membre>>(new Map())
  const [chargement, setChargement] = useState(true)
  const [indisponible, setIndisponible] = useState(false)
  const [enCours, setEnCours] = useState('')
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get('vue')
    if (v === 'achats' || v === 'ventes') setVue(v)
  }, [])

  useEffect(() => {
    if (!pret) return
    if (!user) { window.location.href = '/auth?next=/commandes'; return }
    charger()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret, user, vue])

  async function charger() {
    if (!user) return
    setChargement(true)
    const { data, error } = await supabase.from('commandes').select('*')
      .eq(vue === 'achats' ? 'acheteur_id' : 'vendeur_id', user.id).order('created_at', { ascending: false }).limit(50)
    if (error) { setIndisponible(true); setChargement(false); return }
    const liste = (data as Commande[]) || []
    setCommandes(liste)
    const idsP = [...new Set(liste.map(c => c.produit_id))]
    const idsM = [...new Set(liste.map(c => vue === 'achats' ? c.vendeur_id : c.acheteur_id))]
    const [p, m] = await Promise.all([
      idsP.length ? supabase.from('produits').select('id, titre, images').in('id', idsP) : Promise.resolve({ data: [] }),
      idsM.length ? supabase.from('profiles').select('id, prenom, nom, avatar_url').in('id', idsM) : Promise.resolve({ data: [] }),
    ])
    setProduits(new Map(((p.data as Produit[]) || []).map(x => [x.id, x])))
    setMembres(new Map(((m.data as Membre[]) || []).map(x => [x.id, x])))
    setChargement(false)
  }

  async function traiter(c: Commande, accepter: boolean) {
    if (!accepter && !confirm('Tu n’as pas reçu ' + prixAffiche(c.montant, c.devise) + ' (réf. ' + c.reference + ') ? L’acheteur sera prévenu.')) return
    setErreur(''); setEnCours(c.id)
    try {
      const pos = accepter ? await demanderPosition() : null
      const { error } = await supabase.rpc('dealer_confirmer_commande', {
        p_id: c.id, p_accepter: accepter, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_precision: pos?.precision ?? null,
      })
      if (error) throw new Error('Enregistrement impossible. Réessaie.')
      await charger()
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Enregistrement impossible. Réessaie.')
    }
    setEnCours('')
  }

  function changerVue(v: 'achats' | 'ventes') {
    setVue(v)
    window.history.replaceState(null, '', '/commandes?vue=' + v)
  }

  return (
    <>
      <Header />
      <main style={{ background: 'var(--surface)', minHeight: '100vh', padding: '22px 16px 110px' }}>
        <div style={{ maxWidth: 760, margin: '0 auto' }}>
          <h1 style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.05 }}>Achats <span style={{ color: 'var(--text-secondary)' }}>et ventes</span></h1>
          <p style={{ color: 'var(--text-secondary)', margin: '6px 0 16px', fontSize: 14.5, lineHeight: 1.55 }}>Les paiements mobile money déclarés sur DEALER, avec la position de chacun au moment du paiement et de la confirmation.</p>
          <div className="onglets-pilules" role="group" aria-label="Afficher" style={{ marginBottom: 16 }}>
            <button type="button" aria-pressed={vue === 'ventes'} onClick={() => changerVue('ventes')}>Mes ventes</button>
            <button type="button" aria-pressed={vue === 'achats'} onClick={() => changerVue('achats')}>Mes achats</button>
          </div>

          {erreur && <p role="alert" style={{ background: '#FEE2E2', color: '#991B1B', padding: '12px 16px', borderRadius: 12, fontSize: 14, marginBottom: 12 }}>{erreur}</p>}

          {indisponible ? (
            <p className="gps"><Icone nom="horloge" taille={18} /> Le paiement par mobile money arrive très bientôt sur DEALER.</p>
          ) : chargement ? (
            <p style={{ color: 'var(--text-secondary)', padding: 24, textAlign: 'center' }}>Chargement…</p>
          ) : commandes.length === 0 ? (
            <div className="carte" style={{ padding: 32, textAlign: 'center', borderRadius: 22 }}>
              <p style={{ fontWeight: 800, fontSize: 17, marginBottom: 6 }}>{vue === 'ventes' ? 'Aucune vente payée pour le moment' : 'Aucun achat pour le moment'}</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{vue === 'ventes' ? 'Ajoute tes numéros mobile money dans « Mon compte » : les acheteurs pourront te payer depuis tes annonces.' : 'Sur une annonce, touche « Payer par mobile money ».'}</p>
              {vue === 'ventes' && <a href="/account#mobile-money" className="bouton bouton-principal" style={{ marginTop: 14 }}>Mes numéros mobile money</a>}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {commandes.map(c => {
                const p = produits.get(c.produit_id)
                const autre = membres.get(vue === 'achats' ? c.vendeur_id : c.acheteur_id)
                const s = STATUT[c.statut]
                const carteAutre = vue === 'ventes' ? lienCarte(c.acheteur_lat, c.acheteur_lng) : lienCarte(c.vendeur_lat, c.vendeur_lng)
                const precision = vue === 'ventes' ? c.acheteur_precision : c.vendeur_precision
                return (
                  <article key={c.id} className="carte commande" style={{ borderRadius: 22 }}>
                    <a href={'/product/' + c.produit_id} style={{ flexShrink: 0 }}>
                      {p?.images?.[0]
                        ? <img src={p.images[0]} alt="" style={{ width: 72, height: 72, borderRadius: 16, objectFit: 'cover', display: 'block' }} />
                        : <span style={{ width: 72, height: 72, borderRadius: 16, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="boite" /></span>}
                    </a>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="admin-statut" style={{ background: s.fond, color: s.couleur }}>{s.label}</span>
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>réf. {c.reference} · {dateLongue(c.created_at)}</span>
                      </div>
                      <p style={{ fontWeight: 700, marginTop: 6 }}>{p?.titre || 'Annonce supprimée'}{c.quantite > 1 ? ' × ' + c.quantite : ''}</p>
                      <p style={{ fontSize: 14, marginTop: 2 }}>
                        <strong>{prixAffiche(c.montant, c.devise)}</strong> · {OPERATEURS.find(o => o.code === c.operateur)?.court || c.operateur} depuis le {c.numero_payeur}
                        {c.transaction_id ? ' · transaction ' + c.transaction_id : ''}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                        <Avatar url={autre?.avatar_url} nom={autre?.prenom} taille={26} />
                        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{vue === 'ventes' ? 'Acheteur' : 'Vendeur'} : {nomCourt(autre)}</span>
                        <a href={'/messages/' + (vue === 'ventes' ? c.acheteur_id : c.vendeur_id)} className="lien-discret">Écrire</a>
                        {carteAutre
                          ? <a href={carteAutre} target="_blank" rel="noopener noreferrer" className="pilule" style={{ marginLeft: 'auto' }}><Icone nom="lieu" taille={14} /> Voir sa position{precision ? ' (± ' + precision + ' m)' : ''}</a>
                          : vue === 'achats' && c.statut === 'payee' && <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginLeft: 'auto' }}>Position du vendeur à la confirmation</span>}
                      </div>
                      {vue === 'ventes' && c.statut === 'payee' && (
                        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                          <button type="button" className="bouton bouton-principal" disabled={enCours === c.id} onClick={() => traiter(c, true)} style={{ borderRadius: 12, padding: '10px 14px', fontSize: 14 }}>
                            <Icone nom="lieu" taille={16} /> {enCours === c.id ? 'Localisation…' : 'J’ai reçu l’argent · confirmer'}
                          </button>
                          <button type="button" className="bouton bouton-neutre" disabled={enCours === c.id} onClick={() => traiter(c, false)} style={{ borderRadius: 12, padding: '10px 14px', fontSize: 14 }}>Pas reçu</button>
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </main>
      <BottomNav />
    </>
  )
}
