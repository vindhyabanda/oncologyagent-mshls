"use client"
import { PatientStagingWorkspaceSimple } from "@/components/patient-staging-workspace-simple"
import Header from "@/components/unified-header"
import React from 'react'
import { useRouter } from 'next/navigation'

interface StagingPageProps {
  params: {
    patientId: string
  }
}

function useAuthToken() {
  const [ready, setReady] = React.useState(false)
  const [token, setToken] = React.useState<string | null>(null)
  React.useEffect(() => {
    try { setToken(window.localStorage.getItem('auth_token')) } catch {}
    setReady(true)
  }, [])
  return { token, ready }
}

export default function StagingPage({ params }: StagingPageProps) {
  const { token, ready } = useAuthToken()
  const router = useRouter()
  React.useEffect(() => {
    if (ready && !token) router.replace('/login')
  }, [ready, token, router])
  if (!ready) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>
  if (!token) return null
  return (
    <div className="min-h-screen bg-background">
      <Header title="Staging Workspace" patientId={params.patientId} showBack subtitle="NSCLC Analysis" />

      {/* Main Content */}
      <main className="container mx-auto px-2 py-6 max-w-none">
        <PatientStagingWorkspaceSimple patientId={params.patientId} />
      </main>
    </div>
  )
}
