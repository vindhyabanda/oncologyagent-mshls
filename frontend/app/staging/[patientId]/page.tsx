import { PatientStagingWorkspaceSimple } from "@/components/patient-staging-workspace-simple"
import { Button } from "@/components/ui/button"
import { Activity, ArrowLeft } from "lucide-react"
import Link from "next/link"

interface StagingPageProps {
  params: {
    patientId: string
  }
}

export default function StagingPage({ params }: StagingPageProps) {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-2 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/">
                <Button variant="ghost" size="sm" className="gap-2">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Patients
                </Button>
              </Link>
              <Activity className="h-8 w-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold text-foreground">Staging Workspace</h1>
                <p className="text-sm text-muted-foreground">Patient {params.patientId} - NSCLC Analysis</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-medium">Dr. Sarah Johnson</p>
                <p className="text-xs text-muted-foreground">Oncology Department</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-2 py-6 max-w-none">
        <PatientStagingWorkspaceSimple patientId={params.patientId} />
      </main>
    </div>
  )
}
