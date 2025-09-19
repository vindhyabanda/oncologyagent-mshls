"use client"
import React from 'react'
import Link from 'next/link'

function useAuth() {
  const [token, setToken] = React.useState<string | null>(null)
  React.useEffect(() => {
    try { const t = window.localStorage.getItem('auth_token'); if (t) setToken(t) } catch {}
  }, [])
  return { token }
}

export function SiteNavbar() {
  const { token } = useAuth()
  return (
    <nav className="w-full border-b bg-white/70 backdrop-blur sticky top-0 z-40">
      <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-10">
          <Link href="/" className="font-semibold text-lg tracking-tight">NSCLC Staging</Link>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium">
            <Link href="/" className="hover:text-blue-600 transition-colors">Home</Link>
            <Link href="/staging/PAT41377" className="hover:text-blue-600 transition-colors">Staging</Link>
            <Link href="/about" className="hover:text-blue-600 transition-colors">About</Link>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {token ? (
            <Link href="/logout" className="rounded-md border px-4 py-1.5 text-sm hover:bg-gray-50 transition">Logout</Link>
          ) : (
            <Link href="/login" className="rounded-md bg-blue-600 text-white px-4 py-1.5 text-sm hover:bg-blue-500 transition">Login</Link>
          )}
        </div>
      </div>
    </nav>
  )
}
