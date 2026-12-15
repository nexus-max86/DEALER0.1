'use client'
import { useEffect, useState } from 'react'
import { supabase, assurerProfil } from '@/lib/supabase'
import { useUtilisateur } from '@/lib/useCompte'
import { OPERATEURS, prixAffiche, type CodeOperateur } from '@/lib/catalogue'
import { chargerMobileMoney, demanderPosition, aUnNumero, type MobileMoney } from '@/lib/mobileMoney'
import Icone from './Icone'

// Payer un article par mobile money directement au vendeur.
// L'acheteur déclare son paiement avec sa position GPS ; le vendeur confirme avec la sienne.
export default function AchatMobileMoney({ produit }: { produit: { id: string; titre: string; prix: number; devise?: string | null; vendeur_id: string | null; quantite: number | null } }) {
  const { user, pret } = useUtilisateur()
  const [numeros, setNumeros] = useState<MobileMoney | null>(null)
  const [ouvert, setOuvert] = useState(false)
  const [operateur, setOperateur] = useState<CodeOperateur | ''>('')
  const [quantite, setQuantite] = useState(1)
  const [payeur, setPayeur] = useState('')
  const [transaction, setTransaction] = useState('')
  const [etape, setEtape] = useState('')
  const [erreur, setErreur] = useState('')
  const [reference, setReference] = useState('')

  useEffect(() => {
    if (!user || !produit.vendeur_id || user.id === produit.vendeur_id) return
    chargerMobileMoney(produit.vendeur_id).then(r => {
      if (r && r !== 'indisponible' && aUnNumero(r)) {
        setNumeros(r)
        const dispo = OPERATEURS.filter(o => (r[o.code] || '').trim())
        if (dispo.length === 1) setOperateur(dispo[0].code)
      }
    })
  }, [user, produit.vendeur_id])

  if (!pret || (user && user.id === produit.vendeur_id)) return null

  if (!user) {
    return (
      <a href={'/auth?next=/product/' + produit.id} className="bouton bouton-large" style={{ background: 'var(--encre)', color: 'white', borderRadius: 16, marginBottom: 10 }}>
        <Icone nom="portefeuille" taille={19} /> Se connecter pour payer par mobile money
      </a>
    )
  }
  if (!numeros) return null

  const dispo = OPERATEURS.filter(o => (numeros[o.code] || '').trim())
  const choisi = dispo.find(o => o.code === operateur)
  const stock = Math.max(1, produit.quantite ?? 1)
  const total = produit.prix * quantite

  async function confirmer(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !operateur) { setErreur('Choisis l’opérateur avec lequel tu paies.'); return }
    const numero = payeur.replace(/[^\d+]/g, '')
    if (numero.length < 9) { setErreur('Indique le numéro qui a envoyé l’argent.'); return }
    setErreur('')
    try {
      setEtape('Localisation en cours…')
      const pos = await demanderPosition()
      setEtape('Envoi au vendeur…')
      await assurerProfil(user).catch(() => {})
      const { data, error } = await supabase.from('commandes').insert({
        produit_id: produit.id, quantite, operateur, numero_payeur: numero, transaction_id: transaction.trim() || null,
        acheteur_lat: pos.lat, acheteur_lng: pos.lng, acheteur_precision: pos.precision,
      }).select('reference').single()
      if (error || !data) throw new Error(error?.message.includes('disponible') || error?.message.includes('Stock') || error?.message.includes('5 achats') ? error.message : 'envoi')
      setReference(data.reference)
    } catch (err) {
      const m = err instanceof Error ? err.message : ''
      setErreur(m === 'envoi' ? 'Envoi impossible. Vérifie ta connexion, puis réessaie.' : m)
    }
    setEtape('')
  }

  if (reference) {
    return (
      <div className="carte" role="status" style={{ padding: 18, marginBottom: 12, borderRadius: 20, borderColor: '#86EFAC', background: '#F0FDF4' }}>
        <p style={{ fontWeight: 800, fontSize: 16, color: '#166534', display: 'flex', gap: 8, alignItems: 'center' }}><Icone nom="verifie" taille={20} epaisseur={2.4} /> Paiement déclaré · réf. {reference}</p>
        <p style={{ fontSize: 14, lineHeight: 1.6, marginTop: 6 }}>Le vendeur vérifie son mobile money et confirme la vente. Tu es prévenu dès que c’est fait, avec sa position.</p>
        <a href="/commandes?vue=achats" className="lien-discret" style={{ display: 'inline-block', marginTop: 8 }}>Suivre mes achats</a>
      </div>
    )
  }

  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="bouton bouton-large" style={{ background: 'var(--encre)', color: 'white', borderRadius: 16, marginBottom: 10 }}>
        <Icone nom="portefeuille" taille={19} /> Payer par mobile money
      </button>
    )
  }

  return (
    <form onSubmit={confirmer} className="carte" style={{ padding: 18, marginBottom: 12, borderRadius: 22, display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <p style={{ fontWeight: 800, fontSize: 17 }}>Payer par mobile money</p>
        <button type="button" className="rond" style={{ width: 34, height: 34 }} onClick={() => setOuvert(false)} aria-label="Fermer"><Icone nom="fermer" taille={16} /></button>
      </div>

      <div>
        <p className="etiquette-champ">1. Choisis ton opérateur</p>
        <div className="operateurs">
          {dispo.map(o => (
            <button key={o.code} type="button" className="operateur" aria-pressed={operateur === o.code} onClick={() => setOperateur(o.code)}>
              <span className="operateur-pastille" style={{ background: o.couleur }}>{o.court.slice(0, 2).toUpperCase()}</span> {o.court}
            </button>
          ))}
        </div>
      </div>

      {stock > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span className="etiquette-champ" style={{ margin: 0 }}>Quantité</span>
          <span className="stepper">
            <button type="button" aria-label="Un de moins" disabled={quantite <= 1} onClick={() => setQuantite(quantite - 1)}>−</button>
            <span>{quantite}</span>
            <button type="button" aria-label="Un de plus" disabled={quantite >= Math.min(stock, 99)} onClick={() => setQuantite(quantite + 1)}>+</button>
          </span>
        </div>
      )}

      {choisi && (
        <div>
          <p className="etiquette-champ">2. Envoie {prixAffiche(total, produit.devise)} à ce numéro</p>
          <div className="ligne-numero" style={{ borderRadius: 14 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: choisi.couleur, flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ fontVariantNumeric: 'tabular-nums', display: 'block' }}>{numeros[choisi.code]}</strong>
              {numeros.titulaire && <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>au nom de {numeros.titulaire}</span>}
            </span>
            <button type="button" className="lien-discret" onClick={() => navigator.clipboard?.writeText(numeros[choisi.code] || '')}>Copier</button>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6 }}>Vérifie que le nom affiché par {choisi.court} correspond avant de valider l’envoi.</p>
        </div>
      )}

      <div>
        <p className="etiquette-champ">3. Confirme ton paiement</p>
        <div style={{ display: 'grid', gap: 10 }}>
          <input className="champ" type="tel" inputMode="tel" aria-label="Numéro qui a envoyé l’argent" placeholder="Ton numéro qui a payé (+243 …)" value={payeur} onChange={e => setPayeur(e.target.value)} />
          <input className="champ" maxLength={60} aria-label="Numéro de transaction (facultatif)" placeholder="N° de transaction du SMS (facultatif)" value={transaction} onChange={e => setTransaction(e.target.value)} />
        </div>
      </div>

      <p className="gps">
        <Icone nom="lieu" taille={20} style={{ flexShrink: 0, marginTop: 1 }} />
        <span><strong>Anti-arnaque :</strong> ta position GPS est enregistrée avec ton paiement, et celle du vendeur quand il confirme la vente. Seuls vous deux et l’équipe DEALER la voient.</span>
      </p>

      {erreur && <p role="alert" style={{ color: '#991B1B', fontSize: 14 }}>{erreur}</p>}
      <button type="submit" className="bouton bouton-principal bouton-large" disabled={!!etape || !operateur} style={{ borderRadius: 14 }}>
        <Icone nom="lieu" taille={18} /> {etape || 'J’ai payé · activer ma position'}
      </button>
    </form>
  )
}
