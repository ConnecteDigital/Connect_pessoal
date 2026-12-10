import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Connect Controle',
  description: 'Finanças pessoais: contas, cartões, parcelas e balanço do mês.',
  applicationName: 'Connect Controle',
  appleWebApp: { capable: true, title: 'Controle', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2f1ee' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
}

/*
 * Antes de pintar: tema (claro/escuro/automático, salvo no aparelho) e se a
 * abertura já foi vista nesta sessão (para não piscar).
 */
const SCRIPT_INICIAL = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('tema')||'auto';var m=window.matchMedia('(prefers-color-scheme: dark)');var a=function(){d.dataset.theme=(t==='escuro'||(t==='auto'&&m.matches))?'dark':'light'};a();if(t==='auto'&&m.addEventListener)m.addEventListener('change',a);if(sessionStorage.getItem('abertura')==='1')d.dataset.intro='visto'}catch(e){}})()`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_INICIAL }} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body>{children}</body>
    </html>
  )
}
