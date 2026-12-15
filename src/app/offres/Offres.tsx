'use client'
import { useEffect, useMemo, useState } from 'react'
import { supabase, assurerProfil } from '@/lib/supabase'
import { useUtilisateur } from '@/lib/useCompte'
import { OPERATEURS, LIMITE_GRATUITE, badgesDe, dateLongue, prixAffiche, type CodeOperateur } from '@/lib/catalogue'
import Icone from '@/components/Icone'

type Offre = { code: string; badge: 'pro' | 'verifie'; periode: 'mois' | 'an'; montant: number; libelle: string }
type Numeros = { beneficiaire?: string } & Partial<Record<CodeOperateur, string>>
type Paiement = { id: string; offre: string; montant: number; reference: string; statut: 'en_attente' | 'valide' | 'refuse'; motif_refus: string | null; created_at: string }

const AVANTAGES = {
  pro: {
    titre: 'Boutique',
    sous: 'Vendeur Pro',
    accroche: 'Pour les commerçants qui ont déjà une activité',
    icone: 'boutique',
    couleur: '#8A4513',
    fond: '#F8E6D6',
    liste: [
      'Ta boutique en ligne : bannière, logo, description',
      'Tes articles rangés en rayons, sur toutes les catégories',
      'Annonces illimitées (gratuit : ' + LIMITE_GRATUITE + ')',
      'Statistiques : vues, messages, ventes, taux de contact',
      'Badge « Pro » et mise en avant dans « Vendeurs du moment »',
    ],
  },
  verifie: {
    titre: 'Vérifié',
    sous: 'Vendeur vérifié',
    accroche: 'Pour vendre plus vite en inspirant confiance',
    icone: 'bouclier',
    couleur: '#166534',
    fond: '#DCFCE7',
    liste: [
      'Badge « Vérifié » sur ton profil et tes annonces',
      'Ton numéro mobile money contrôlé par l’équipe DEALER',
      'Statistiques : vues, messages, ventes, taux de contact',
      'Mis en avant dans « Vendeurs du moment » sur l’accueil',
      'Aucune pièce d’identité à envoyer',
    ],
  },
} as const

const GRATUIT = [
  'Jusqu’à ' + LIMITE_GRATUITE + ' annonces actives',
  'Messagerie et alertes de disponibilité',
  'Paiement par mobile money avec position GPS',
  'Idéal pour vendre un livre, un téléphone, un habit…',
]

export default function Offres() {
  const { user, pret } = useUtilisateur()
  const [offres, setOffres] = useState<Offre[]>([])
  const [numeros, setNumeros] = useState<Numeros>({})
  const [profil, setProfil] = useState<{ pro_jusqua: string | null; verifie_jusqua: string | null } | null>(null)
  const [paiements, setPaiements] = useState<Paiement[]>([])
  const [periode, setPeriode] = useState<'mois' | 'an'>('mois')
  const [choix, setChoix] = useState<Offre | null>(null)
  const [operateur, setOperateur] = useState<CodeOperateur | ''>('')
  const [numeroPayeur, setNumeroPayeur] = useState('')
  const [transaction, setTransaction] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirme, setConfirme] = useState<Paiement | null>(null)

  useEffect(() => {
    supabase.from('offres').select('code, badge, periode, montant, libelle').order('ordre').then(({ data }) => setOffres((data as Offre[]) || []))
    supabase.from('parametres').select('valeur').eq('cle', 'paiement').maybeSingle().then(({ data }) => setNumeros((data?.valeur as Numeros) || {}))
  }, [])

  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('pro_jusqua, verifie_jusqua').eq('id', user.id).maybeSingle().then(({ data }) => setProfil(data))
    supabase.from('paiements').select('id, offre, montant, reference, statut, motif_refus, created_at').order('created_at', { ascending: false }).limit(5)
      .then(({ data }) => setPaiements((data as Paiement[]) || []))
  }, [user, confirme])

  const operateursDispo = OPERATEURS.filter(o => (numeros[o.code] || '').trim())
  const badges = badgesDe(profil)
  const parBadge = useMemo(() => ({
    pro: offres.find(o => o.badge === 'pro' && o.periode === periode),
    verifie: offres.find(o => o.badge === 'verifie' && o.periode === periode),
  }), [offres, periode])
  const libelleOffre = (code: string) => offres.find(o => o.code === code)?.libelle || code

  function economie(badge: 'pro' | 'verifie') {
    const mois = offres.find(o => o.badge === badge && o.periode === 'mois')
    const an = offres.find(o => o.badge === badge && o.periode === 'an')
    if (!mois || !an) return null
    const gain = mois.montant * 12 - an.montant
    return gain > 0 ? prixAffiche(gain) : null
  }

  function choisir(o: Offre | undefined) {
    if (!o) return
    if (!user) { window.location.href = '/auth?next=/offres'; return }
    setChoix(o); setErreur(''); setConfirme(null)
    if (!operateur && operateursDispo.length === 1) setOperateur(operateursDispo[0].code)
    setTimeout(() => document.getElementById('paiement')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  async function envoyer(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !choix) return
    const numero = numeroPayeur.replace(/[^\d+]/g, '')
    if (!operateur) { setErreur('Choisis l’opérateur avec lequel tu as payé.'); return }
    if (numero.length < 9) { setErreur('Indique le numéro qui a envoyé l’argent.'); return }
    setEnvoi(true); setErreur('')
    try {
      await assurerProfil(user).catch(() => {})
      const { data, error } = await supabase.from('paiements')
        .insert({ offre: choix.code, operateur, numero_payeur: numero, transaction_id: transaction.trim() || null })
        .select('id, offre, montant, reference, statut, motif_refus, created_at').single()
      if (error || !data) throw new Error(error?.message || 'paiement')
      setConfirme(data as Paiement)
      setChoix(null); setTransaction('')
      setTimeout(() => document.getElementById('paiement')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (err) {
      const m = err instanceof Error ? err.message : ''
      setErreur(m.includes('3 paiements') ? 'Tu as déjà 3 paiements en attente : attends leur validation.'
        : 'Envoi impossible. Vérifie ta connexion, puis réessaie.')
    }
    setEnvoi(false)
  }

  return (
    <main style={{ background: 'var(--surface)', minHeight: '100vh', padding: '24px 16px 96px' }}>
      <div style={{ maxWidth: 1040, margin: '0 auto' }}>
        <h1 style={{ fontSize: 'clamp(34px, 7vw, 52px)', fontWeight: 800, lineHeight: 1.02 }}>Particulier ou boutique,<br /><span style={{ color: 'var(--text-secondary)' }}>choisis ta formule</span></h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 10, marginBottom: 20, lineHeight: 1.6, maxWidth: 640 }}>
          Tu veux juste vendre quelques articles pour un petit revenu ? Reste gratuit. Tu as déjà une activité commerciale ? Ouvre ta boutique en ligne. Paiement par mobile money.
        </p>

        {pret && user && (badges.pro || badges.verifie) && (
          <div className="carte" style={{ padding: '12px 16px', marginBottom: 16, display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 14, borderRadius: 16 }}>
            {badges.pro && <span><strong>Boutique</strong> active jusqu’au {dateLongue(profil?.pro_jusqua)}</span>}
            {badges.verifie && <span><strong>Vendeur vérifié</strong> actif jusqu’au {dateLongue(profil?.verifie_jusqua)}</span>}
            <span style={{ color: 'var(--text-secondary)' }}>Un nouveau paiement prolonge ta formule.</span>
          </div>
        )}

        <section className="offres-boutique">
          <p className="titre-affiche" style={{ fontSize: 'clamp(34px, 8vw, 56px)' }}>Une boutique ?<br /><span style={{ color: '#5DC8D1' }}>Ouvre-la ici.</span></p>
          <p style={{ color: 'rgba(255,255,255,0.75)', marginTop: 12, fontSize: 15.5, maxWidth: 460, lineHeight: 1.6 }}>Tu vends déjà ? Ta boutique en ligne, avec tes rayons, ta bannière et tes statistiques.</p>
          {pret && !user && <a href="/auth?mode=inscription&next=/offres" className="bouton" style={{ marginTop: 18, background: 'var(--white)', color: 'var(--text)', borderRadius: 16 }}>Créer mon compte</a>}
        </section>

        <div className="choix-periode" role="group" aria-label="Durée">
          <button type="button" aria-pressed={periode === 'mois'} onClick={() => setPeriode('mois')}>1 mois</button>
          <button type="button" aria-pressed={periode === 'an'} onClick={() => setPeriode('an')}>1 an <span className="pastille-eco">2 mois offerts</span></button>
        </div>

        <div className="formules">
          <section className="formule">
            <span className="stat-icone" style={{ width: 44, height: 44, borderRadius: 14 }}><Icone nom="utilisateur" taille={22} /></span>
            <p className="surtitre" style={{ marginTop: 6 }}>Particulier</p>
            <h2 className="formule-nom">Gratuit</h2>
            <p className="formule-aide">Pour vendre de temps en temps et se faire un petit revenu</p>
            <p style={{ margin: '14px 0 2px' }}><span style={{ fontFamily: "'Inter Tight', Inter, sans-serif", fontSize: 38, fontWeight: 800 }}>0 $</span></p>
            <p style={{ minHeight: 20 }} />
            <ul>
              {GRATUIT.map(l => <li key={l}><Icone nom="verifie" taille={18} epaisseur={2.4} style={{ color: 'var(--primary)', marginTop: 1 }} /> {l}</li>)}
              <li style={{ color: 'var(--text-secondary)' }}><Icone nom="fermer" taille={18} epaisseur={2.2} style={{ marginTop: 1 }} /> Pas de statistiques</li>
            </ul>
            <a href="/sell" className="bouton bouton-neutre bouton-large" style={{ borderRadius: 14 }}>Publier une annonce</a>
          </section>
          {(['pro', 'verifie'] as const).map(b => {
            const a = AVANTAGES[b]
            const o = parBadge[b]
            const actif = b === 'pro' ? badges.pro : badges.verifie
            const sombre = b === 'pro'
            return (
              <section key={b} className={'formule' + (sombre ? ' formule-sombre' : '')} style={choix?.badge === b ? { boxShadow: '0 0 0 3px ' + a.couleur } : undefined}>
                <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="stat-icone" style={{ background: a.fond, color: a.couleur, width: 44, height: 44, borderRadius: 14, margin: 0 }}><Icone nom={a.icone} taille={22} /></span>
                  {sombre && <span className="pilule pilule-live">Commerçants</span>}
                </span>
                <p className="surtitre" style={{ marginTop: 6, color: sombre ? 'rgba(255,255,255,0.65)' : undefined }}>{a.sous}</p>
                <h2 className="formule-nom">{a.titre}</h2>
                <p className="formule-aide">{a.accroche}</p>
                <p style={{ margin: '14px 0 2px' }}>
                  <span style={{ fontFamily: "'Inter Tight', Inter, sans-serif", fontSize: 38, fontWeight: 800 }}>{o ? prixAffiche(o.montant) : '…'}</span>
                  <span style={{ opacity: 0.65 }}> / {periode === 'mois' ? 'mois' : 'an'}</span>
                </p>
                <p style={{ fontSize: 13, color: sombre ? '#F4B98A' : 'var(--cuivre)', fontWeight: 700, minHeight: 20 }}>
                  {periode === 'an' && economie(b) ? 'Tu économises ' + economie(b) : ''}
                </p>
                <ul>
                  {a.liste.map(l => (
                    <li key={l}><Icone nom="verifie" taille={18} epaisseur={2.4} style={{ color: sombre ? '#5DC8D1' : a.couleur, marginTop: 1 }} /> {l}</li>
                  ))}
                </ul>
                <button type="button" className="bouton bouton-large" disabled={!o} onClick={() => choisir(o)}
                  style={{ borderRadius: 14, background: sombre ? 'white' : 'var(--primary)', color: sombre ? 'var(--text)' : 'white' }}>
                  {actif ? 'Prolonger' : b === 'pro' ? 'Ouvrir ma boutique' : 'Devenir vérifié'} · {o ? prixAffiche(o.montant) : ''}
                </button>
              </section>
            )
          })}
        </div>

        <div id="paiement" style={{ scrollMarginTop: 80 }} />

        {confirme && (
          <section className="carte" style={{ padding: 22, marginTop: 20, borderColor: '#86EFAC', background: '#F0FDF4' }} role="status">
            <h2 style={{ fontSize: 19, fontWeight: 800, display: 'flex', gap: 8, alignItems: 'center', color: '#166534' }}><Icone nom="verifie" taille={22} epaisseur={2.4} /> Paiement envoyé pour validation</h2>
            <p style={{ marginTop: 8, lineHeight: 1.6 }}>
              {libelleOffre(confirme.offre)} · {prixAffiche(confirme.montant)} · réf. <strong>{confirme.reference}</strong><br />
              L’équipe DEALER vérifie ton paiement, en général sous 24 h. Tu reçois une notification dès que ton badge est activé.
            </p>
          </section>
        )}

        {choix && (
          <section className="carte" style={{ padding: 22, marginTop: 20, borderRadius: 22 }}>
            <h2 style={{ fontSize: 19, fontWeight: 800 }}>Payer {prixAffiche(choix.montant)} · {choix.libelle}</h2>

            {operateursDispo.length === 0 ? (
              <p style={{ marginTop: 10, color: 'var(--text-secondary)' }}>Le paiement par mobile money arrive très bientôt. Reviens dans quelques jours.</p>
            ) : (
              <>
                <p className="etiquette-champ" style={{ marginTop: 14 }}>1. Envoie {prixAffiche(choix.montant)} sur l’un de ces numéros{numeros.beneficiaire ? ' (au nom de ' + numeros.beneficiaire + ')' : ''}</p>
                <div style={{ display: 'grid', gap: 8 }}>
                  {operateursDispo.map(o => (
                    <div key={o.code} className="ligne-numero">
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: o.couleur, flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{o.label}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{numeros[o.code]}</strong>
                      <button type="button" className="lien-discret" onClick={() => navigator.clipboard?.writeText(numeros[o.code] || '')}>Copier</button>
                    </div>
                  ))}
                </div>

                <form onSubmit={envoyer} style={{ marginTop: 18, display: 'grid', gap: 14 }}>
                  <p className="etiquette-champ" style={{ margin: 0 }}>2. Dis-nous comment tu as payé</p>
                  <div>
                    <label className="etiquette-champ" htmlFor="operateur">Opérateur utilisé</label>
                    <select id="operateur" className="champ" value={operateur} onChange={e => setOperateur(e.target.value as CodeOperateur)}>
                      <option value="">Choisir…</option>
                      {operateursDispo.map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="etiquette-champ" htmlFor="numero-payeur">Numéro qui a envoyé l’argent</label>
                    <input id="numero-payeur" className="champ" inputMode="tel" placeholder="+243 97 000 0000" value={numeroPayeur} onChange={e => setNumeroPayeur(e.target.value)} />
                  </div>
                  <div>
                    <label className="etiquette-champ" htmlFor="transaction">Numéro de transaction <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(facultatif, dans le SMS de confirmation)</span></label>
                    <input id="transaction" className="champ" maxLength={60} value={transaction} onChange={e => setTransaction(e.target.value)} />
                  </div>
                  {choix.badge === 'verifie' && (
                    <p className="gps"><Icone nom="bouclier" taille={18} style={{ flexShrink: 0 }} /> Paie depuis le numéro mobile money enregistré à ton nom : c’est ce numéro que l’équipe DEALER vérifie. Aucune pièce d’identité n’est demandée.</p>
                  )}
                  {erreur && <p role="alert" style={{ color: '#991B1B', fontSize: 14 }}>{erreur}</p>}
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="submit" className="bouton bouton-principal" disabled={envoi}>{envoi ? 'Envoi…' : 'J’ai payé, envoyer'}</button>
                    <button type="button" className="bouton bouton-neutre" onClick={() => setChoix(null)}>Annuler</button>
                  </div>
                </form>
              </>
            )}
          </section>
        )}

        {paiements.length > 0 && (
          <section style={{ marginTop: 24 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>Mes paiements</h2>
            <div className="carte" style={{ padding: '4px 16px' }}>
              {paiements.map(p => (
                <div key={p.id} className="admin-ligne">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="admin-titre">{libelleOffre(p.offre)} · {prixAffiche(p.montant)}</p>
                    <p className="admin-meta">Réf. {p.reference} · {dateLongue(p.created_at)}{p.statut === 'refuse' && p.motif_refus ? ' · ' + p.motif_refus : ''}</p>
                  </div>
                  <span className="admin-statut" style={p.statut === 'valide' ? { background: '#DCFCE7', color: '#166534' } : p.statut === 'refuse' ? { background: '#FEE2E2', color: '#991B1B' } : { background: '#FEF3C7', color: '#92400E' }}>
                    {p.statut === 'valide' ? 'Validé' : p.statut === 'refuse' ? 'Refusé' : 'En attente'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
