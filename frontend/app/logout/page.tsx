"use client"
import React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function LogoutPage() {
  const router = useRouter()
  const [done, setDone] = React.useState(false)
  React.useEffect(() => {
    try {
      window.localStorage.removeItem('auth_token')
    } catch {}
    setDone(true)
    const t = setTimeout(() => {
      router.push('/')
      router.refresh()
    }, 1500)
    return () => clearTimeout(t)
  }, [router])

  return (
    <div className="mx-auto max-w-md pt-16 text-center">
      <h1 className="text-2xl font-semibold mb-4">Logged Out</h1>
      <p className="text-sm text-gray-600 mb-6">{done ? 'You have been signed out.' : 'Signing you out…'}</p>
      <Link href="/login" className="inline-block rounded-md bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-500">Return to Login</Link>
    </div>
  )
}
