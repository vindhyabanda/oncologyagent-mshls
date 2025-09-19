import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { GeistMono } from 'geist/font/mono'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

// Load Inter font
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'NSCLC Staging Platform',
  description: 'Non-Small Cell Lung Cancer Analysis System',
  generator: 'v0.app',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className={`font-sans ${GeistMono.variable} min-h-screen flex flex-col`}>        
        <main className="flex-1">{children}</main>
        <Analytics />
      </body>
    </html>
  )
}
// NavbarShell is a client component wrapper imported from components
