'use client'
import { supabase } from './supabase'
import { OPERATEURS, numeroWhatsApp, type CodeOperateur } from './catalogue'

// Numéros mobile money d'un vendeur (table « mobile_money », lisible par les membres connectés)
export type MobileMoney = { titulaire: string | null } & Partial<Record<CodeOperateur, string | null>>

export function aUnNumero(m: MobileMoney | null | undefined) {
  return !!m && OPERATEURS.some(o => (m[o.code] || '').trim())
}

// null = pas encore de numéro ; 'indisponible' = la base n'a pas encore la table (mise à jour à faire)
export async function chargerMobileMoney(userId: string): Promise<MobileMoney | null | 'indisponible'> {
  const { data, error } = await supabase.from('mobile_money').select('titulaire, airtel, mpesa, orange, afrimoney').eq('user_id', userId).maybeSingle()
  if (error) return 'indisponible'
  return (data as MobileMoney) || null
}

// Vérifie les numéros saisis ; renvoie un message d'erreur ou null
export function verifierNumeros(m: MobileMoney): string | null {
  if (!aUnNumero(m)) return 'Ajoute au moins un numéro mobile money (Airtel Money, M-Pesa, Orange Money ou Afrimoney).'
  for (const o of OPERATEURS) {
    const n = (m[o.code] || '').trim()
    if (n && !numeroWhatsApp(n)) return 'Le numéro ' + o.label + ' n’est pas valide (ex. +243 97 000 0000).'
  }
  if (!(m.titulaire || '').trim() || (m.titulaire || '').trim().length < 2) return 'Indique le nom du titulaire, tel qu’il apparaît chez l’opérateur.'
  return null
}

export async function enregistrerMobileMoney(userId: string, m: MobileMoney) {
  const ligne = {
    user_id: userId,
    titulaire: (m.titulaire || '').trim() || null,
    airtel: (m.airtel || '').trim() || null,
    mpesa: (m.mpesa || '').trim() || null,
    orange: (m.orange || '').trim() || null,
    afrimoney: (m.afrimoney || '').trim() || null,
    maj_le: new Date().toISOString(),
  }
  return supabase.from('mobile_money').upsert(ligne, { onConflict: 'user_id' })
}

export type Position = { lat: number; lng: number; precision: number }

// Demande la position GPS de l'appareil (obligatoire pour déclarer ou confirmer un paiement)
export function demanderPosition(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { reject(new Error('Ton téléphone ne permet pas la localisation.')); return }
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) }),
      e => reject(new Error(e.code === e.PERMISSION_DENIED
        ? 'Localisation refusée. Autorise la localisation pour DEALER dans les réglages du navigateur, puis réessaie.'
        : 'Position introuvable. Active le GPS (localisation) de ton téléphone, puis réessaie.')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    )
  })
}
