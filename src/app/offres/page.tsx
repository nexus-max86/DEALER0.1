import type { Metadata } from 'next'
import Header from '@/components/Header'
import BottomNav from '@/components/BottomNav'
import Offres from './Offres'

export const metadata: Metadata = {
  title: 'Formules : particulier, boutique, vendeur vérifié',
  description: 'Particulier gratuit, boutique en ligne pour les commerçants, badge Vendeur vérifié. Statistiques incluses dans les formules payantes. Paiement par mobile money.',
}

export default function PageOffres() {
  return (
    <>
      <Header />
      <Offres />
      <BottomNav />
    </>
  )
}
