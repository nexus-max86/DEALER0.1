// Catégories, villes, états et photos du site.
// Les photos d'illustration viennent d'Unsplash (licence libre, usage commercial autorisé).

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dealer-0-1.vercel.app').replace(/\/$/, '')

// Image Unsplash recadrée et compressée à la largeur demandée
export function photo(id: string, largeur = 800, hauteur?: number) {
  const h = hauteur ? '&h=' + hauteur : ''
  return 'https://images.unsplash.com/' + id + '?auto=format&fit=crop&q=70&w=' + largeur + h
}

export type Categorie = { slug: string; label: string; icon: string; photo: string }

// DEALER vise d'abord les étudiants : livres et fournitures passent devant.
export const CATEGORIES: Categorie[] = [
  { slug: 'livres', label: 'Livres & ouvrages', icon: '📚', photo: 'photo-1524995997946-a1c2e315a42f' },
  { slug: 'fournitures', label: 'Fournitures', icon: '✏️', photo: 'photo-1503676260728-1c00da094a0b' },
  { slug: 'chaussures', label: 'Chaussures', icon: '👟', photo: 'photo-1552346154-21d32810aba3' },
  { slug: 'vetements', label: 'Vêtements', icon: '👕', photo: 'photo-1489987707025-afc232f7ea0f' },
  { slug: 'telephones', label: 'Téléphones', icon: '📱', photo: 'photo-1523206489230-c012c64b2b48' },
  { slug: 'beaute', label: 'Beauté', icon: '💄', photo: 'photo-1522335789203-aabd1fc54bc9' },
  { slug: 'electronique', label: 'Électronique', icon: '💻', photo: 'photo-1496181133206-80ce9b88a853' },
  { slug: 'automobile', label: 'Automobile', icon: '🚗', photo: 'photo-1547245324-d777c6f05e80' },
  { slug: 'sport', label: 'Sport', icon: '⚽', photo: 'photo-1579952363873-27f3bade9f55' },
  { slug: 'autre', label: 'Autre', icon: '📦', photo: 'photo-1483985988355-763728e1935b' },
]

export function categorie(slug: string | null | undefined): Categorie | undefined {
  return CATEGORIES.find(c => c.slug === (slug || '').toLowerCase())
}

export const VILLES = ['Lubumbashi', 'Kinshasa', 'Kolwezi', 'Likasi', 'Goma', 'Bukavu']

export const ETATS = ['Neuf avec étiquette', 'Neuf sans étiquette', 'Très bon état', 'Bon état', 'État correct']

// Photo d'accueil : un marché animé (Unsplash)
export const PHOTO_ACCUEIL = { id: 'photo-1777065851469-71aef898a26f', credit: 'Photo Unsplash' }

export const PHOTOS_ETAPES = {
  photographier: 'photo-1581442616850-7bcff1d80af7',
  publier: 'photo-1573496782432-8690d8148c46',
  vendre: 'photo-1777065851469-71aef898a26f',
}

// Numéro au format international pour WhatsApp (RDC : +243)
export function numeroWhatsApp(tel: string | null | undefined): string | null {
  let n = (tel || '').replace(/[^\d+]/g, '')
  if (!n) return null
  if (n.startsWith('+')) n = n.slice(1)
  else if (n.startsWith('00')) n = n.slice(2)
  else if (n.startsWith('0')) n = '243' + n.slice(1)
  else if (n.length === 9) n = '243' + n
  return n.length >= 10 && n.length <= 15 ? n : null
}

// Monnaies acceptées : le dollar et le franc congolais (FC). Le vendeur choisit pour chaque annonce.
export type Devise = 'USD' | 'CDF'
export const DEVISES: { code: Devise; symbole: string; label: string }[] = [
  { code: 'USD', symbole: '$', label: 'Dollar ($)' },
  { code: 'CDF', symbole: 'FC', label: 'Franc congolais (FC)' },
]

export function prixAffiche(prix: number | string | null | undefined, devise?: string | null) {
  const n = Number(prix)
  if (!isFinite(n)) return ''
  if (devise === 'CDF') return Math.round(n).toLocaleString('fr-FR') + ' FC'
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' $'
}

export function datePublication(iso: string | null | undefined) {
  if (!iso) return ''
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : iso + 'Z')
  const minutes = Math.round((Date.now() - d.getTime()) / 60000)
  if (minutes < 60) return 'il y a ' + Math.max(1, minutes) + ' min'
  const heures = Math.round(minutes / 60)
  if (heures < 24) return 'il y a ' + heures + ' h'
  const jours = Math.round(heures / 24)
  if (jours < 7) return 'il y a ' + jours + ' jour' + (jours > 1 ? 's' : '')
  return 'le ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

// Disponibilité d'une annonce. En base : 'actif' = disponible.
// 'suspendu' = masquée par l'administrateur : seul l'admin peut poser ou retirer ce statut.
export type Statut = 'actif' | 'reserve' | 'vendu' | 'suspendu'
export const STATUTS: Record<Statut, { label: string; couleur: string; fond: string; aide: string }> = {
  actif: { label: 'Disponible', couleur: '#166534', fond: '#DCFCE7', aide: 'Visible et achetable' },
  reserve: { label: 'Réservé', couleur: '#8A4513', fond: '#F8E6D6', aide: 'Un acheteur l’a réservé' },
  vendu: { label: 'Vendu', couleur: '#475569', fond: '#E8ECEF', aide: 'Plus disponible' },
  suspendu: { label: 'Indisponible', couleur: '#991B1B', fond: '#FEE2E2', aide: 'Suspendue par l’équipe DEALER' },
}
// Statuts que le vendeur peut choisir lui-même
export const STATUTS_VENDEUR: Statut[] = ['actif', 'reserve', 'vendu']

export function statutDe(valeur: string | null | undefined): Statut {
  return valeur === 'reserve' || valeur === 'vendu' || valeur === 'suspendu' ? valeur : 'actif'
}

// « Dernier article », « 3 en stock »… seulement pour un article disponible
export function libelleStock(quantite: number | null | undefined, statut: string | null | undefined): string | null {
  if (statutDe(statut) !== 'actif') return null
  const q = Number(quantite ?? 1)
  if (q <= 1) return 'Dernier article'
  return q + ' en stock'
}

export function nomCourt(p: { prenom?: string | null; nom?: string | null } | null | undefined) {
  if (!p) return 'Membre'
  return (p.prenom || 'Membre') + (p.nom ? ' ' + String(p.nom)[0].toUpperCase() + '.' : '')
}

export function heureMessage(iso: string | null | undefined) {
  if (!iso) return ''
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : iso + 'Z')
  const maintenant = new Date()
  const memeJour = d.toDateString() === maintenant.toDateString()
  if (memeJour) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const hier = new Date(maintenant.getTime() - 86400000)
  if (d.toDateString() === hier.toDateString()) return 'hier'
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

// ——— Badges payants et paiement mobile money ———

// Nombre d'annonces actives (disponibles ou réservées) sans le badge Pro. La base applique la même limite.
export const LIMITE_GRATUITE = 10

type AvecBadges = { pro_jusqua?: string | null; verifie_jusqua?: string | null } | null | undefined
export function badgesDe(p: AvecBadges) {
  const maintenant = Date.now()
  return {
    pro: !!p?.pro_jusqua && new Date(p.pro_jusqua).getTime() > maintenant,
    verifie: !!p?.verifie_jusqua && new Date(p.verifie_jusqua).getTime() > maintenant,
  }
}

export const OPERATEURS = [
  { code: 'airtel', label: 'Airtel Money', court: 'Airtel', couleur: '#ED1C24' },
  { code: 'mpesa', label: 'M-Pesa (Vodacom)', court: 'M-Pesa', couleur: '#E60000' },
  { code: 'orange', label: 'Orange Money', court: 'Orange', couleur: '#FF7900' },
  { code: 'afrimoney', label: 'Afrimoney (Africell)', court: 'Afrimoney', couleur: '#5B2A86' },
] as const
export type CodeOperateur = typeof OPERATEURS[number]['code']

// Statistiques réservées aux abonnés (Vendeur Pro ou Vendeur vérifié)
export function estAbonne(p: AvecBadges) {
  const b = badgesDe(p)
  return b.pro || b.verifie
}

// Pseudo affiché sous le nom : @prenom_nom, sans accents
export function pseudoDe(p: { prenom?: string | null; nom?: string | null } | null | undefined) {
  const brut = [p?.prenom, p?.nom].filter(Boolean).join('_') || 'membre'
  return '@' + brut.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24)
}

export function lienCarte(lat: number | null | undefined, lng: number | null | undefined) {
  if (lat == null || lng == null) return null
  return 'https://www.google.com/maps?q=' + lat.toFixed(6) + ',' + lng.toFixed(6)
}

export function dateLongue(iso: string | null | undefined) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Message d'erreur lisible quand la base refuse une annonce de plus
export function estLimiteAnnonces(message: string | null | undefined) {
  return (message || '').includes('LIMITE_ANNONCES')
}
