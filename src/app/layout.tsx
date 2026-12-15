import type { Metadata, Viewport } from 'next'
import './globals.css'
import CookieBanner from '@/components/CookieBanner'
import ApplicationMobile from '@/components/ApplicationMobile'
import BienvenueInstallation from '@/components/BienvenueInstallation'
import { SITE_URL } from '@/lib/catalogue'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'DEALER - Marketplace de Lubumbashi', template: '%s | DEALER' },
  description: 'Achetez et vendez facilement à Lubumbashi. Vêtements, chaussures, téléphones et plus encore sur DEALER.',
  openGraph: {
    title: 'DEALER - Marketplace de Lubumbashi',
    description: 'Achetez et vendez facilement à Lubumbashi.',
    images: ['https://images.unsplash.com/photo-1777065851469-71aef898a26f?auto=format&fit=crop&q=70&w=1200&h=630'],
    url: SITE_URL,
    siteName: 'DEALER',
    locale: 'fr_CD',
    type: 'website',
  },
  robots: { index: true, follow: true },
  applicationName: 'DEALER',
  // Installation sur iPhone (Safari → Partager → Sur l'écran d'accueil)
  appleWebApp: { capable: true, title: 'DEALER', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  themeColor: '#007782',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Inter+Tight:wght@600;700;800;900&display=swap" rel="stylesheet" />
        {/* Thème choisi dans Paramètres, appliqué avant l'affichage pour éviter un flash blanc */}
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('dealer-theme');if(t==='auto')t=matchMedia('(prefers-color-scheme: dark)').matches?'sombre':'jour';if(t==='sombre')document.documentElement.setAttribute('data-theme','sombre')}catch(e){}" }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'LocalBusiness',
          name: 'DEALER Marketplace',
          description: 'Marketplace de Lubumbashi',
          url: SITE_URL,
          address: { '@type': 'PostalAddress', addressLocality: 'Lubumbashi', addressCountry: 'CD' },
        })}} />
      </head>
      <body>
        {children}
        <CookieBanner />
        <ApplicationMobile />
        <BienvenueInstallation />
      </body>
    </html>
  )
}
