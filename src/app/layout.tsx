import type { Metadata } from 'next'
import './globals.css'
import { SafraProvider } from '@/lib/SafraContext'
import { PropriedadeProvider } from '@/contexts/PropriedadeContext'

export const metadata: Metadata = {
  title: 'AgroFlow',
  description: 'Sistema de gestão agrícola',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Prevents flash of wrong theme — runs before React hydrates */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var t = localStorage.getItem('agroflow-theme');
            if (t === 'light') {
              document.documentElement.classList.remove('dark');
            } else {
              document.documentElement.classList.add('dark');
            }
          } catch(e) {
            document.documentElement.classList.add('dark');
          }
        ` }} />
      </head>
      <body>
        <SafraProvider>
          <PropriedadeProvider>
            {children}
          </PropriedadeProvider>
        </SafraProvider>
      </body>
    </html>
  )
}
