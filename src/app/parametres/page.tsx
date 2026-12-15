import type { Metadata } from 'next'
import Header from '@/components/Header'
import BottomNav from '@/components/BottomNav'
import Parametres from './Parametres'

export const metadata: Metadata = { title: 'Paramètres', robots: { index: false } }

export default function Page() {
  return (
    <>
      <Header />
      <main className="container" style={{ maxWidth: 640, padding: '24px 0 40px' }}>
        <Parametres />
      </main>
      <BottomNav />
    </>
  )
}
