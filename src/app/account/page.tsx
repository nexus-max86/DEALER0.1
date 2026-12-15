'use client'
import { useState, useEffect, useRef } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, assurerProfil } from '@/lib/supabase'
import { STATUTS, STATUTS_VENDEUR, VILLES, LIMITE_GRATUITE, OPERATEURS, prixAffiche, statutDe, badgesDe, dateLongue, estLimiteAnnonces, estAbonne, pseudoDe, categorie } from '@/lib/catalogue'
import { chargerMobileMoney, enregistrerMobileMoney, verifierNumeros, aUnNumero, type MobileMoney } from '@/lib/mobileMoney'
import { redimensionner, cheminDepuisUrl } from '@/lib/images'
import Header from '@/components/Header'
import BottomNav from '@/components/BottomNav'
import Avatar from '@/components/Avatar'
import Icone from '@/components/Icone'
import BadgeStatut from '@/components/BadgeStatut'
import VitrineProfil, { type AvisVitrine } from '@/components/VitrineProfil'

type Profil = { id: string; prenom: string | null; nom: string | null; telephone: string | null; ville: string | null; bio: string | null; avatar_url: string | null; created_at?: string; pro_jusqua?: string | null; verifie_jusqua?: string | null; boutique_nom?: string | null; boutique_description?: string | null; boutique_banniere?: string | null }
type Annonce = { id: string; titre: string; prix: number; devise?: string | null; images: string[] | null; categorie: string | null; statut: string | null; quantite: number; vendus: number; vues: number; created_at: string }

const BIO_MAX = 500

export default function Account() {
  const [user, setUser] = useState<User | null>(null)
  const [profil, setProfil] = useState<Profil | null>(null)
  const [annonces, setAnnonces] = useState<Annonce[]>([])
  const [messagesRecus, setMessagesRecus] = useState(0)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ prenom: '', nom: '', telephone: '', ville: 'Lubumbashi', bio: '' })
  const [boutique, setBoutique] = useState({ nom: '', description: '' })
  const [boutiqueEnvoi, setBoutiqueEnvoi] = useState(false)
  const [mm, setMm] = useState<MobileMoney>({ titulaire: '' })
  const [mmEtat, setMmEtat] = useState<'ok' | 'vide' | 'indisponible'>('vide')
  const [mmEnvoi, setMmEnvoi] = useState(false)
  const [avis, setAvis] = useState<AvisVitrine | null>(null)
  const [nbAvis, setNbAvis] = useState(0)
  const inputBanniere = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const [photoEnvoi, setPhotoEnvoi] = useState(false)
  const [info, setInfo] = useState('')
  const [erreur, setErreur] = useState('')
  const inputPhoto = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { window.location.href = '/auth?next=/account'; return }
      const u = session.user
      setUser(u)
      await assurerProfil(u).catch(() => {})
      const [p, a, m] = await Promise.all([
        supabase.from('profiles').select('id, prenom, nom, telephone, ville, bio, avatar_url, created_at, pro_jusqua, verifie_jusqua, boutique_nom').eq('id', u.id).maybeSingle(),
        supabase.from('produits').select('id, titre, prix, devise, images, categorie, statut, quantite, vendus, vues, created_at').eq('vendeur_id', u.id).order('created_at', { ascending: false }),
        supabase.from('messages').select('id', { count: 'exact', head: true }).eq('destinataire_id', u.id),
      ])
      let pr = p.data as Profil | null
      if (pr) {
        // Colonnes de la boutique : lues à part (absentes tant que la base n'est pas mise à jour)
        const extra = await supabase.from('profiles').select('boutique_description, boutique_banniere').eq('id', u.id).maybeSingle()
        if (!extra.error && extra.data) pr = { ...pr, ...extra.data }
        setProfil(pr)
        setForm({ prenom: pr.prenom || '', nom: pr.nom || '', telephone: pr.telephone || '', ville: pr.ville || 'Lubumbashi', bio: pr.bio || '' })
        setBoutique({ nom: pr.boutique_nom || '', description: pr.boutique_description || '' })
      }
      const numeros = await chargerMobileMoney(u.id)
      if (numeros === 'indisponible') setMmEtat('indisponible')
      else if (numeros) { setMm(numeros); setMmEtat(aUnNumero(numeros) ? 'ok' : 'vide') }
      const { data: dernierAvis, count } = await supabase.from('avis').select('note, commentaire, auteur_id', { count: 'exact' })
        .eq('vendeur_id', u.id).not('commentaire', 'is', null).order('created_at', { ascending: false }).limit(1)
      setNbAvis(count || 0)
      const a0 = dernierAvis?.[0]
      if (a0?.commentaire) {
        const { data: auteur } = await supabase.from('profiles').select('prenom, nom, avatar_url').eq('id', a0.auteur_id).maybeSingle()
        setAvis({ texte: a0.commentaire, note: a0.note, auteur: [auteur?.prenom, auteur?.nom].filter(Boolean).join(' ') || 'Un acheteur', avatar: auteur?.avatar_url || null })
      }
      setAnnonces(((a.data as Annonce[]) || []).map(x => ({ ...x, quantite: x.quantite ?? 1, vendus: x.vendus ?? 0, vues: x.vues ?? 0 })))
      setMessagesRecus(m.count || 0)
      setLoading(false)
    }
    load()
  }, [])

  const minuterieInfo = useRef<ReturnType<typeof setTimeout> | null>(null)
  function annoncer(texte: string) {
    setErreur(''); setInfo(texte)
    if (minuterieInfo.current) clearTimeout(minuterieInfo.current)
    minuterieInfo.current = setTimeout(() => setInfo(''), 3500)
  }

  async function sauvegarder(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    if (!form.prenom.trim()) { setErreur('Indique au moins ton prénom.'); return }
    setSaving(true); setErreur('')
    const changements = {
      prenom: form.prenom.trim(), nom: form.nom.trim() || null, telephone: form.telephone.trim() || null, ville: form.ville, bio: form.bio.trim() || null,
    }
    const { error } = await supabase.from('profiles').update(changements).eq('id', user.id)
    setSaving(false)
    if (error) { setErreur('Profil non enregistré. Réessaie dans un instant.'); return }
    setProfil(prev => prev ? { ...prev, ...changements } : prev)
    window.dispatchEvent(new Event('dealer:profil'))
    annoncer('Profil enregistré.')
  }

  async function sauvegarderBoutique(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    const nomB = boutique.nom.trim()
    if (nomB.length < 2) { setErreur('Le nom de ta boutique doit faire au moins 2 caractères.'); return }
    setBoutiqueEnvoi(true); setErreur('')
    const { error } = await supabase.from('profiles').update({ boutique_nom: nomB }).eq('id', user.id)
    const desc = await supabase.from('profiles').update({ boutique_description: boutique.description.trim() || null }).eq('id', user.id)
    setBoutiqueEnvoi(false)
    if (error) { setErreur('Boutique non enregistrée. Réessaie dans un instant.'); return }
    setProfil(prev => prev ? { ...prev, boutique_nom: nomB, ...(desc.error ? {} : { boutique_description: boutique.description.trim() || null }) } : prev)
    annoncer(desc.error ? 'Nom de la boutique enregistré.' : 'Boutique enregistrée.')
  }

  async function changerBanniere(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier || !user) return
    setBoutiqueEnvoi(true); setErreur('')
    try {
      const blob = await redimensionner(fichier, 1600)
      const chemin = user.id + '/banniere-' + Date.now() + '.jpg'
      const { error } = await supabase.storage.from('avatars').upload(chemin, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (error) throw new Error(error.message)
      const url = supabase.storage.from('avatars').getPublicUrl(chemin).data.publicUrl
      const { error: e2 } = await supabase.from('profiles').update({ boutique_banniere: url }).eq('id', user.id)
      if (e2) { await supabase.storage.from('avatars').remove([chemin]).catch(() => {}); throw new Error(e2.message) }
      const ancienne = cheminDepuisUrl(profil?.boutique_banniere, 'avatars')
      if (ancienne) await supabase.storage.from('avatars').remove([ancienne]).catch(() => {})
      setProfil(prev => prev ? { ...prev, boutique_banniere: url } : prev)
      annoncer('Bannière de la boutique mise à jour.')
    } catch {
      setErreur('Bannière non enregistrée. Choisis une photo JPG ou PNG, puis réessaie.')
    }
    setBoutiqueEnvoi(false)
  }

  async function sauvegarderNumeros(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    const probleme = verifierNumeros(mm)
    if (probleme) { setErreur(probleme); return }
    setMmEnvoi(true); setErreur('')
    await assurerProfil(user).catch(() => {})
    const { error } = await enregistrerMobileMoney(user.id, mm)
    setMmEnvoi(false)
    if (error) { setErreur('Numéros non enregistrés. Réessaie dans un instant.'); return }
    setMmEtat('ok')
    annoncer('Numéros mobile money enregistrés.')
  }

  async function changerPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier || !user) return
    setPhotoEnvoi(true); setErreur('')
    try {
      const blob = await redimensionner(fichier, 400, true)
      const chemin = user.id + '/' + Date.now() + '.jpg'
      const { error } = await supabase.storage.from('avatars').upload(chemin, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (error) throw new Error(error.message)
      const url = supabase.storage.from('avatars').getPublicUrl(chemin).data.publicUrl
      const { error: e2 } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id)
      if (e2) throw new Error(e2.message)
      const ancien = cheminDepuisUrl(profil?.avatar_url, 'avatars')
      if (ancien) await supabase.storage.from('avatars').remove([ancien]).catch(() => {})
      setProfil(prev => prev ? { ...prev, avatar_url: url } : prev)
      window.dispatchEvent(new Event('dealer:profil'))
      annoncer('Photo de profil mise à jour.')
    } catch {
      setErreur('Photo non enregistrée. Choisis une photo JPG ou PNG, puis réessaie.')
    }
    setPhotoEnvoi(false)
  }

  async function retirerPhoto() {
    if (!user || !profil?.avatar_url) return
    const ancien = cheminDepuisUrl(profil.avatar_url, 'avatars')
    await supabase.from('profiles').update({ avatar_url: null }).eq('id', user.id)
    if (ancien) await supabase.storage.from('avatars').remove([ancien]).catch(() => {})
    setProfil({ ...profil, avatar_url: null })
    window.dispatchEvent(new Event('dealer:profil'))
  }

  async function majAnnonce(a: Annonce, changements: Partial<Annonce>, message: string) {
    const { data, error } = await supabase.from('produits').update(changements).eq('id', a.id).select('statut, quantite, vendus').single()
    if (error && estLimiteAnnonces(error.message)) { setErreur('Tu as déjà ' + LIMITE_GRATUITE + ' annonces actives. Passe Vendeur Pro pour en avoir plus, ou marque une annonce comme vendue.'); return }
    if (error || !data) { setErreur('Modification non enregistrée. Réessaie.'); return }
    setAnnonces(prev => prev.map(x => x.id === a.id ? { ...x, statut: data.statut, quantite: data.quantite, vendus: data.vendus } : x))
    annoncer(message)
  }

  async function supprimerAnnonce(a: Annonce) {
    if (!confirm('Supprimer définitivement « ' + a.titre + ' » ?')) return
    const { error } = await supabase.from('produits').delete().eq('id', a.id)
    if (error) { setErreur('Suppression impossible. Réessaie.'); return }
    const chemins = (a.images || []).map(u => cheminDepuisUrl(u, 'produits')).filter(Boolean) as string[]
    if (chemins.length) await supabase.storage.from('produits').remove(chemins).catch(() => {})
    setAnnonces(prev => prev.filter(x => x.id !== a.id))
    annoncer('Annonce supprimée.')
  }

  async function deconnecter() {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  if (loading) return <><Header /><main style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}><p style={{ color: 'var(--text-secondary)' }}>Chargement…</p></main></>

  const enVente = annonces.filter(a => statutDe(a.statut) === 'actif').length
  const reservees = annonces.filter(a => statutDe(a.statut) === 'reserve').length
  const enStock = annonces.filter(a => statutDe(a.statut) === 'actif' || statutDe(a.statut) === 'reserve').reduce((t, a) => t + (a.quantite || 0), 0)
  const ventes = annonces.reduce((t, a) => t + (a.vendus || 0) + (statutDe(a.statut) === 'vendu' && !a.vendus ? 1 : 0), 0)
  const vues = annonces.reduce((t, a) => t + (a.vues || 0), 0)
  const plusVue = [...annonces].sort((x, y) => (y.vues || 0) - (x.vues || 0))[0]

  const badges = badgesDe(profil)
  const abonne = estAbonne(profil)
  const categoriesVendues = [...new Set(annonces.map(a => categorie(a.categorie)?.label).filter(Boolean))].slice(0, 3) as string[]
  const tauxContact = vues ? Math.round(messagesRecus / vues * 100) : 0

  const statistiques: { icone: string; valeur: number; label: string; aide: string; suffixe?: string }[] = [
    { icone: 'etiquette', valeur: enVente, label: 'En vente', aide: reservees ? reservees + ' réservée' + (reservees > 1 ? 's' : '') + ' en plus' : 'Annonces disponibles' },
    { icone: 'boite', valeur: enStock, label: 'Articles en stock', aide: 'Disponibles et réservés' },
    { icone: 'verifie', valeur: ventes, label: 'Ventes', aide: 'Articles marqués vendus' },
    { icone: 'oeil', valeur: vues, label: 'Vues', aide: plusVue && plusVue.vues ? 'La plus vue : ' + plusVue.titre : 'Visites de tes annonces' },
    { icone: 'message', valeur: messagesRecus, label: 'Messages reçus', aide: 'Depuis ton inscription' },
    { icone: 'graphique', valeur: tauxContact, suffixe: ' %', label: 'Taux de contact', aide: 'Messages reçus pour 100 vues' },
  ]

  return (
    <>
      <Header />
      <main style={{ background: 'var(--surface)', minHeight: '100vh', padding: '16px 12px 110px' }}>
        <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

          {info && <div role="status" className="toast">{info}</div>}
          {erreur && <div role="alert" style={{ background: '#FEE2E2', color: '#991B1B', padding: '12px 16px', borderRadius: 10, fontSize: 14, fontWeight: 500 }}>{erreur}</div>}

          {/* Vitrine inspirée des profils des applis sociales */}
          <VitrineProfil
            photoFond={profil?.avatar_url || annonces.find(a => a.images?.[0])?.images?.[0] || null}
            prenom={profil?.prenom || 'Mon compte'}
            nom={profil?.nom}
            pseudo={pseudoDe(profil)}
            bio={profil?.bio || (annonces.length ? null : 'Ajoute quelques mots sur toi : ce que tu vends, ton quartier, tes horaires.')}
            chiffres={[
              { valeur: enVente, label: 'En vente' },
              { valeur: ventes, label: 'Vendus' },
              { valeur: nbAvis, label: 'Avis' },
            ]}
            pilules={[
              profil?.ville || 'Lubumbashi',
              ...(badges.pro ? ['Boutique'] : []),
              ...(badges.verifie ? ['Vérifié'] : []),
              ...categoriesVendues,
              ...(profil?.created_at ? ['Depuis ' + new Date(profil.created_at).getFullYear()] : []),
            ]}
            photos={annonces.filter(a => a.images?.[0] && statutDe(a.statut) !== 'suspendu').slice(0, 12).map(a => ({ id: a.id, image: a.images![0], titre: a.titre }))}
            avis={avis}
            retour="/"
            boutonDroite={<a href="#profil" className="bouton-noir" style={{ background: 'var(--white)', color: 'var(--text)' }}><Icone nom="crayon" taille={16} /> Modifier</a>}
            actions={<>
              <button type="button" onClick={() => inputPhoto.current?.click()} disabled={photoEnvoi} aria-label="Changer la photo de profil" className="rond rond-sombre"><Icone nom="photo" taille={18} /></button>
              <a href="/messages" className="rond" aria-label="Mes messages" style={{ border: 'none' }}><Icone nom="message" taille={18} /></a>
            </>}
          />
          <input ref={inputPhoto} type="file" accept="image/*" onChange={changerPhoto} style={{ display: 'none' }} />
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: -6, padding: '0 4px' }}>
            <button type="button" className="lien-discret" onClick={() => inputPhoto.current?.click()} disabled={photoEnvoi}>{photoEnvoi ? 'Envoi de la photo…' : profil?.avatar_url ? 'Changer la photo' : 'Ajouter une photo de profil'}</button>
            {profil?.avatar_url && <button type="button" className="lien-discret" style={{ color: 'var(--text-secondary)' }} onClick={retirerPhoto}>Retirer la photo</button>}
            {user && <a href={badges.pro && profil?.boutique_nom ? '/boutique/' + user.id : '/profile/' + user.id} className="lien-discret">{badges.pro && profil?.boutique_nom ? 'Voir ma boutique' : 'Voir mon profil public'}</a>}
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>{user?.email}</span>
          </div>

          {/* Formule */}
          <section className="carte" style={{ padding: 18, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', borderRadius: 22 }}>
            <span className="stat-icone" style={{ background: badges.pro ? '#F8E6D6' : 'var(--primary-light)', color: badges.pro ? '#8A4513' : 'var(--primary)', margin: 0, width: 44, height: 44, borderRadius: 14 }}><Icone nom={badges.pro ? 'boutique' : badges.verifie ? 'bouclier' : 'utilisateur'} taille={20} /></span>
            <div style={{ flex: 1, minWidth: 220, fontSize: 14, lineHeight: 1.6 }}>
              <p style={{ fontWeight: 800, fontSize: 16 }}>{badges.pro ? 'Boutique · Vendeur Pro' : badges.verifie ? 'Vendeur vérifié' : 'Particulier · gratuit'}</p>
              {badges.pro && <p>Boutique active jusqu’au <strong>{dateLongue(profil?.pro_jusqua)}</strong></p>}
              {badges.verifie && <p>Badge Vérifié actif jusqu’au <strong>{dateLongue(profil?.verifie_jusqua)}</strong></p>}
              {!badges.pro && <p style={{ color: 'var(--text-secondary)' }}>{enVente + reservees} / {LIMITE_GRATUITE} annonces actives{!badges.verifie ? ' · statistiques réservées aux abonnés' : ''}</p>}
            </div>
            <a href="/offres" className="bouton bouton-secondaire" style={{ padding: '9px 14px', fontSize: 14, borderRadius: 12 }}>{badges.pro || badges.verifie ? 'Prolonger ou changer' : 'Voir les formules'}</a>
          </section>

          {/* Statistiques : réservées aux abonnés */}
          <section>
            <div className="entete-section"><h2>Mes <span>statistiques</span></h2>{!abonne && <span className="pilule" style={{ fontSize: 12 }}><Icone nom="etoile" taille={14} /> Abonnés</span>}</div>
            {abonne ? (
              <div className="grille-stats">
                {statistiques.map(s => (
                  <div key={s.label} className="carte stat" style={{ borderRadius: 20 }}>
                    <span className="stat-icone"><Icone nom={s.icone} taille={18} /></span>
                    <p className="stat-valeur">{s.valeur.toLocaleString('fr-FR')}{s.suffixe || ''}</p>
                    <p className="stat-label">{s.label}</p>
                    <p className="stat-aide">{s.aide}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="verrou carte" style={{ borderRadius: 22 }}>
                <div className="grille-stats verrou-flou" aria-hidden="true" style={{ padding: 12 }}>
                  {statistiques.map(s => (
                    <div key={s.label} className="carte stat"><p className="stat-valeur">{(s.label.length * 37) % 400}</p><p className="stat-label">{s.label}</p></div>
                  ))}
                </div>
                <div className="verrou-message">
                  <p style={{ fontWeight: 800, fontSize: 17 }}>Vois qui regarde tes annonces</p>
                  <p style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 380 }}>Vues, messages, ventes, taux de contact et annonce la plus vue : inclus dans Vendeur vérifié et Boutique.</p>
                  <a href="/offres" className="bouton bouton-principal" style={{ marginTop: 6, borderRadius: 14 }}>Débloquer mes statistiques</a>
                </div>
              </div>
            )}
          </section>

          {/* Mobile money */}
          <section className="carte" style={{ padding: 22, borderRadius: 22 }} id="mobile-money">
            <h2 className="titre-section" style={{ fontSize: 19, marginBottom: 4 }}>Mes numéros mobile money</h2>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Les acheteurs te paient directement sur ces numéros depuis tes annonces. Ils ne sont visibles que par les membres connectés.</p>
            {mmEtat === 'indisponible' ? (
              <p className="gps"><Icone nom="horloge" taille={18} /> Le paiement par mobile money arrive très bientôt sur DEALER.</p>
            ) : (
              <form onSubmit={sauvegarderNumeros} style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                  {OPERATEURS.map(o => (
                    <div key={o.code}>
                      <label htmlFor={'mm-' + o.code} className="etiquette-champ" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: o.couleur }} /> {o.label}</label>
                      <input id={'mm-' + o.code} className="champ" type="tel" inputMode="tel" placeholder="+243 …" value={mm[o.code] || ''} onChange={e => setMm({ ...mm, [o.code]: e.target.value })} />
                    </div>
                  ))}
                </div>
                <div>
                  <label htmlFor="mm-titulaire" className="etiquette-champ">Nom du titulaire <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(tel qu’il s’affiche chez l’opérateur)</span></label>
                  <input id="mm-titulaire" className="champ" maxLength={80} value={mm.titulaire || ''} onChange={e => setMm({ ...mm, titulaire: e.target.value })} placeholder="Ex. : Mado Kabeya" />
                </div>
                <button type="submit" className="bouton bouton-principal" disabled={mmEnvoi} style={{ justifySelf: 'start' }}>{mmEnvoi ? 'Enregistrement…' : mmEtat === 'ok' ? 'Mettre à jour mes numéros' : 'Enregistrer mes numéros'}</button>
              </form>
            )}
          </section>

          {/* Boutique */}
          {badges.pro ? (
            <section className="carte" style={{ padding: 22, borderRadius: 22 }}>
              <div className="entete-section" style={{ marginBottom: 4 }}><h2 style={{ fontSize: 19 }}>Ma boutique</h2>{user && profil?.boutique_nom && <a href={'/boutique/' + user.id}>Voir la boutique</a>}</div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Ta vitrine en ligne : bannière, logo (ta photo de profil), description et rayons créés à partir des catégories de tes annonces.</p>
              <button type="button" onClick={() => inputBanniere.current?.click()} disabled={boutiqueEnvoi}
                style={{ position: 'relative', width: '100%', height: 140, borderRadius: 18, overflow: 'hidden', border: '1.5px dashed var(--border)', background: 'var(--surface)', cursor: 'pointer', marginBottom: 14, padding: 0 }}>
                {profil?.boutique_banniere && <img src={profil.boutique_banniere} alt="Bannière de la boutique" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
                <span className="pilule" style={{ position: 'relative', zIndex: 1 }}><Icone nom="photo" taille={16} /> {profil?.boutique_banniere ? 'Changer la bannière' : 'Ajouter une bannière'}</span>
              </button>
              <input ref={inputBanniere} type="file" accept="image/*" onChange={changerBanniere} style={{ display: 'none' }} />
              <form onSubmit={sauvegarderBoutique} style={{ display: 'grid', gap: 12 }}>
                <div><label htmlFor="boutique" className="etiquette-champ">Nom de la boutique</label><input id="boutique" className="champ" maxLength={60} value={boutique.nom} onChange={e => setBoutique({ ...boutique, nom: e.target.value })} placeholder="Ex. : Chez Mado Électronique" /></div>
                <div>
                  <label htmlFor="boutique-desc" className="etiquette-champ">Description <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(adresse, horaires, livraison…)</span></label>
                  <textarea id="boutique-desc" className="champ" rows={3} maxLength={400} value={boutique.description} onChange={e => setBoutique({ ...boutique, description: e.target.value })} placeholder="Ex. : Téléphones et accessoires neufs. Avenue Mama Yemo, ouvert du lundi au samedi, livraison en ville." style={{ resize: 'vertical' }} />
                </div>
                <button type="submit" className="bouton bouton-principal" disabled={boutiqueEnvoi} style={{ justifySelf: 'start' }}>{boutiqueEnvoi ? 'Enregistrement…' : 'Enregistrer la boutique'}</button>
              </form>
            </section>
          ) : (
            <a href="/offres" className="carte" style={{ padding: 20, borderRadius: 22, display: 'flex', gap: 14, alignItems: 'center', background: 'var(--encre)', color: 'white', borderColor: 'var(--text)' }}>
              <span className="rond rond-sombre"><Icone nom="boutique" taille={20} /></span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 800, fontSize: 16 }}>Tu as un commerce ? Ouvre ta boutique</span>
                <span style={{ display: 'block', fontSize: 13.5, color: 'rgba(255,255,255,0.72)' }}>Bannière, rayons par catégorie, annonces illimitées et statistiques.</span>
              </span>
              <Icone nom="suite" taille={20} />
            </a>
          )}

          {/* Annonces */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12 }}>
              <h2 className="titre-section" style={{ fontSize: 22 }}>Mes annonces <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{annonces.length}</span></h2>
              <a href="/sell" className="bouton bouton-principal" style={{ padding: '9px 14px', fontSize: 14 }}><Icone nom="plus" taille={18} /> Nouvelle annonce</a>
            </div>
            {annonces.length === 0 ? (
              <div className="carte" style={{ padding: 32, textAlign: 'center' }}>
                <p style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Tu n’as pas encore d’annonce</p>
                <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>Publie ton premier article : il apparaît sur l’accueil tout de suite.</p>
                <a href="/sell" className="bouton bouton-principal">Publier une annonce</a>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {annonces.map(a => {
                  const statut = statutDe(a.statut)
                  return (
                    <div key={a.id} className="carte annonce-gestion">
                      <a href={'/product/' + a.id} style={{ flexShrink: 0 }}>
                        {a.images?.[0]
                          ? <img src={a.images[0]} alt="" style={{ width: 72, height: 72, borderRadius: 10, objectFit: 'cover', display: 'block' }} />
                          : <span style={{ width: 72, height: 72, borderRadius: 10, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="boite" /></span>}
                      </a>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <a href={'/product/' + a.id} style={{ display: 'block', fontSize: 15, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.titre}</a>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 800 }}>{prixAffiche(a.prix, a.devise)}</span>
                          <BadgeStatut statut={a.statut} quantite={a.quantite} petit />
                        </div>
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icone nom="oeil" taille={14} /> {a.vues} vue{a.vues > 1 ? 's' : ''}</span>
                          <span>{a.vendus} vendu{a.vendus > 1 ? 's' : ''}</span>
                        </p>
                      </div>
                      {statut === 'suspendu' ? (
                      <div className="annonce-actions">
                        <p role="note" style={{ fontSize: 13, color: '#991B1B', background: '#FEE2E2', borderRadius: 8, padding: '8px 10px', display: 'flex', gap: 6, alignItems: 'flex-start', maxWidth: 320 }}>
                          <Icone nom="bouclier" taille={16} style={{ flexShrink: 0, marginTop: 1 }} /> Suspendue par l’équipe DEALER : cette annonce n’est plus visible sur le site.
                        </p>
                        <button type="button" aria-label={'Supprimer ' + a.titre} className="bouton bouton-neutre" style={{ padding: '7px 9px', color: '#B42318', alignSelf: 'flex-end' }} onClick={() => supprimerAnnonce(a)}>
                          <Icone nom="poubelle" taille={17} />
                        </button>
                      </div>
                      ) : (
                      <div className="annonce-actions">
                        <div className="choix-statut" role="group" aria-label={'Disponibilité de ' + a.titre}>
                          {STATUTS_VENDEUR.map(s => (
                            <button key={s} type="button" aria-pressed={statut === s}
                              onClick={() => statut !== s && majAnnonce(a, { statut: s, ...(s === 'actif' && a.quantite === 0 ? { quantite: 1 } : {}) }, 'Disponibilité mise à jour : ' + STATUTS[s].label.toLowerCase() + '.')}
                              style={statut === s ? { background: STATUTS[s].fond, color: STATUTS[s].couleur, borderColor: STATUTS[s].couleur } : undefined}>
                              {STATUTS[s].label}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                          <span className="stepper" aria-label="Stock">
                            <button type="button" aria-label="Retirer un article du stock" disabled={a.quantite <= 0} onClick={() => majAnnonce(a, { quantite: a.quantite - 1 }, 'Stock mis à jour.')}>−</button>
                            <span>{a.quantite}</span>
                            <button type="button" aria-label="Ajouter un article au stock" onClick={() => majAnnonce(a, { quantite: a.quantite + 1 }, 'Stock mis à jour.')}>+</button>
                          </span>
                          {statut !== 'vendu' && a.quantite > 0 && (
                            <button type="button" className="bouton bouton-secondaire" style={{ padding: '7px 10px', fontSize: 13 }}
                              onClick={() => majAnnonce(a, { quantite: a.quantite - 1, vendus: a.vendus + 1 }, 'Vente enregistrée.')}>
                              Vendu +1
                            </button>
                          )}
                          <button type="button" aria-label={'Supprimer ' + a.titre} className="bouton bouton-neutre" style={{ padding: '7px 9px', color: '#B42318' }} onClick={() => supprimerAnnonce(a)}>
                            <Icone nom="poubelle" taille={17} />
                          </button>
                        </div>
                      </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Profil */}
          <section className="carte" style={{ padding: 22, borderRadius: 22, scrollMarginTop: 80 }} id="profil">
            <h2 className="titre-section" style={{ fontSize: 19, marginBottom: 4 }}>Mon profil</h2>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Ces informations apparaissent sur tes annonces et ton profil public.</p>
            <form onSubmit={sauvegarder} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div><label htmlFor="prenom" className="etiquette-champ">Prénom</label><input id="prenom" className="champ" value={form.prenom} onChange={e => setForm({ ...form, prenom: e.target.value })} autoComplete="given-name" /></div>
                <div><label htmlFor="nom" className="etiquette-champ">Nom <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(seule l’initiale est affichée)</span></label><input id="nom" className="champ" value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })} autoComplete="family-name" /></div>
                <div><label htmlFor="tel" className="etiquette-champ">Numéro WhatsApp <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(facultatif)</span></label><input id="tel" type="tel" inputMode="tel" className="champ" value={form.telephone} onChange={e => setForm({ ...form, telephone: e.target.value })} placeholder="+243 97 000 0000" autoComplete="tel" /></div>
                <div><label htmlFor="ville" className="etiquette-champ">Ville</label><select id="ville" className="champ" value={form.ville} onChange={e => setForm({ ...form, ville: e.target.value })}>{VILLES.map(v => <option key={v}>{v}</option>)}</select></div>
              </div>
              <div>
                <label htmlFor="bio" className="etiquette-champ">À propos de toi <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(facultatif)</span></label>
                <textarea id="bio" className="champ" rows={4} maxLength={BIO_MAX} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })}
                  placeholder="Ce que tu vends, où tu te trouves à Lubumbashi, tes horaires pour les rendez-vous…" style={{ resize: 'vertical' }} />
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'right', marginTop: 4 }}>{form.bio.length} / {BIO_MAX}</p>
              </div>
              <button type="submit" disabled={saving} className="bouton bouton-principal" style={{ alignSelf: 'flex-start' }}>{saving ? 'Enregistrement…' : 'Enregistrer le profil'}</button>
            </form>
          </section>

          <section style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/messages" className="bouton bouton-neutre"><Icone nom="message" taille={18} /> Mes messages</a>
            <a href="/favorites" className="bouton bouton-neutre"><Icone nom="coeur" taille={18} /> Mes favoris</a>
            <a href="/commandes" className="bouton bouton-neutre"><Icone nom="portefeuille" taille={18} /> Mes achats et ventes</a>
            <button type="button" onClick={deconnecter} className="bouton bouton-neutre" style={{ marginLeft: 'auto' }}><Icone nom="sortie" taille={18} /> Se déconnecter</button>
          </section>
        </div>
      </main>
      <BottomNav />
    </>
  )
}
