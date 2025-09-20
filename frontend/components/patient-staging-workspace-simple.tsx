"use client"

import { useState, useEffect, useMemo, Suspense } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Upload, FileText, Brain, Scan, Download, Maximize, X, Expand } from "lucide-react"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import EnhancedMedicalViewer from "@/components/enhanced-medical-viewer"
import { AIChatInterface } from "@/components/ai-chat-interface"
import { dicomFileService, DicomFile } from "@/lib/dicom-file-service"
import { niftiFileService, NiftiFile, NiftiSeries } from "@/lib/nifti-file-service"

interface PatientStagingWorkspaceProps {
  patientId: string
}

// Mock clinical data - we'll keep this for now
const clinicalData = {
  PAT10001: {
    name: "John Smith",
    age: 67,
    stage: "T2N1M0",
    clinicalNotes: {
      summary: "67-year-old male with newly diagnosed NSCLC. Primary tumor located in right upper lobe with mediastinal lymph node involvement.",
      tnmStaging: {
        t: "T2 - Tumor >3cm but ≤5cm in greatest dimension",
        n: "N1 - Metastasis in ipsilateral peribronchial and/or ipsilateral hilar lymph nodes",
        m: "M0 - No distant metastasis",
      },
      keyFindings: [
        { text: "Primary tumor measures 4.2cm in right upper lobe", evidenceId: 1 },
        { text: "Enlarged right hilar lymph nodes (largest 2.1cm)", evidenceId: 1 },
        { text: "No evidence of distant metastases", evidenceId: 1 },
        { text: "Pleural surfaces appear intact", evidenceId: 1 },
      ],
    },
  },
  PAT40121: {
    name: "Emily Carter",
    age: 65,
    stage: "T1N0M0",
    clinicalNotes: {
      summary: "Patient with mammography screening images for breast cancer evaluation.",
      tnmStaging: {
        t: "T1 - Tumor ≤2cm in greatest dimension",
        n: "N0 - No regional lymph node metastasis",
        m: "M0 - No distant metastasis",
      },
      keyFindings: [
        { text: "Mammography images available for review", evidenceId: 1 },
        { text: "Multiple views captured", evidenceId: 2 },
        { text: "High quality imaging", evidenceId: 3 },
        { text: "Screening protocol followed", evidenceId: 4 },
      ],
    },
  },
  PAT41377: {
    name: "Michael Thompson",
    age: 62,
    stage: "T3N0M0",
    clinicalNotes: {
      summary: "62-year-old male with non-small cell lung cancer. Locally advanced primary tumor with no nodal involvement.",
      tnmStaging: {
        t: "T3 - Tumor >5cm but ≤7cm, or tumor with separate nodules in different ipsilateral lobe",
        n: "N0 - No regional lymph node metastasis",
        m: "M0 - No distant metastasis",
      },
      keyFindings: [
        { text: "Primary tumor measures 6.8cm in left lower lobe", evidenceId: 1 },
        { text: "No mediastinal or hilar lymphadenopathy", evidenceId: 2 },
        { text: "No pleural effusion identified", evidenceId: 3 },
        { text: "CT chest shows locally advanced disease", evidenceId: 4 },
      ],
    },
  },
}

export function PatientStagingWorkspaceSimple({ patientId }: PatientStagingWorkspaceProps) {
  const [selectedFile, setSelectedFile] = useState<NiftiSeries | null>(null)
  const [niftiSeries, setNiftiSeries] = useState<NiftiSeries[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showHistologyModal, setShowHistologyModal] = useState(false)
  
  const patient = clinicalData[patientId as keyof typeof clinicalData] || clinicalData.PAT10001

  // Load NIfTI series for the patient
  useEffect(() => {
    const loadNiftiSeries = async () => {
      try {
        setLoading(true)
        setError(null)
        
        console.log(`Loading NIfTI series for patient: ${patientId}`)
        const series = await niftiFileService.getSeriesByPatient(patientId)
        console.log(`Found ${series.length} NIfTI series:`, series)
        
        setNiftiSeries(series)
        
        // Auto-select first series if available
        if (series.length > 0 && !selectedFile) {
          setSelectedFile(series[0])
          console.log(`Auto-selected first series: ${series[0].name}`)
        }
      } catch (err: any) {
        console.error('Error loading NIfTI series:', err)
        setError(`Failed to load NIfTI series: ${err.message}`)
      } finally {
        setLoading(false)
      }
    }

    if (patientId) {
      loadNiftiSeries()
    }
  }, [patientId])

  // Deduplicate series by seriesId for UI (show one tile per series)
  const dedupedSeries = useMemo(() => {
    const map = new Map<string, NiftiSeries>()
    for (const s of niftiSeries) {
      if (!map.has(s.seriesId)) {
        map.set(s.seriesId, s)
      }
    }
    return Array.from(map.values())
  }, [niftiSeries])

  const handleSeriesSelect = (series: NiftiSeries) => {
    console.log(`Selected series: ${series.name}`)
    setSelectedFile(series)
  }

  return (
    <div className="space-y-6">
      {/* Patient Info Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                Patient: {patient.name} ({patientId})
              </CardTitle>
              <div className="flex items-center gap-4 mt-2">
                <span className="text-sm text-muted-foreground">Age: {patient.age}</span>
                <Badge variant="outline" className="font-mono">
                  Current Stage: {patient.stage}
                </Badge>
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Evidence Section (Tabbed) */}
      <Card className="h-[520px] flex flex-col">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Evidence
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col overflow-hidden">
          <Tabs defaultValue="ct" className="w-full flex-1 flex flex-col overflow-hidden">
            <TabsList className="mb-4 grid grid-cols-2 max-w-xs">
              <TabsTrigger value="ct">CT Scans</TabsTrigger>
              <TabsTrigger value="histology" disabled={patientId !== 'PAT41377'}>Histology</TabsTrigger>
            </TabsList>
            <TabsContent value="ct" className="mt-0 focus-visible:outline-none flex-1 overflow-hidden">
              <div className="h-full flex flex-col overflow-hidden">
              <div className="text-sm text-muted-foreground mb-4">Available NIfTI series with AI analysis for {patient.name}</div>
              {loading && (
                <div className="flex items-center justify-center p-8">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                    <p className="text-sm text-muted-foreground">Loading NIfTI series...</p>
                  </div>
                </div>
              )}
              {error && (
                <div className="p-4 border border-destructive rounded-lg">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}
              {!loading && !error && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto pr-1">
                  {dedupedSeries.map((series) => (
                    <div
                      key={series.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                        selectedFile?.id === series.id ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted/50"
                      }`}
                      onClick={() => handleSeriesSelect(series)}
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate">{series.name}</p>
                          {series.hasOverlay && (
                            <Badge variant="destructive" className="text-xs">AI</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{series.description}</p>
                        <p className="text-xs text-muted-foreground">Size: {series.totalSize}</p>
                        {series.hasOverlay && (
                          <p className="text-xs text-green-600">✓ Overlay Available</p>
                        )}
                      </div>
                    </div>
                  ))}
                  {niftiSeries.length === 0 && !loading && (
                    <div className="col-span-full text-center p-8">
                      <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p className="text-muted-foreground">No NIfTI series found for patient {patientId}</p>
                      <p className="text-xs text-muted-foreground mt-2">
                        NIfTI series should be generated and available in the nifti_output directory
                      </p>
                    </div>
                  )}
                </div>
              )}
              </div>
            </TabsContent>
            <TabsContent value="histology" className="mt-0 focus-visible:outline-none flex-1 overflow-hidden">
              <div className="h-full flex flex-col overflow-y-auto pr-1">
              {patientId === 'PAT41377' ? (
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="relative group w-full md:w-80">
                    <img
                      src="/histology.png"
                      alt="Histology slide for patient PAT41377"
                      className="w-full h-auto rounded border object-cover cursor-pointer"
                      loading="lazy"
                      onClick={() => setShowHistologyModal(true)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowHistologyModal(true)}
                      className="absolute top-2 right-2 inline-flex items-center gap-1 text-xs px-2 py-1 rounded bg-background/70 backdrop-blur border shadow hover:bg-background"
                    >
                      <Expand className="h-3 w-3" />
                      Expand
                    </button>
                  </div>
                  <div className="text-sm space-y-3">
                    <p className="font-medium text-foreground">
                      Predicted histology: <span className="text-primary font-semibold">Adenocarcinoma (NSCLC subtype)</span>
                    </p>
                    <p className="text-sm text-muted-foreground">Confidence score: <span className="font-semibold text-foreground">94%</span></p>
                    <p className="text-sm text-green-600 flex items-center gap-1">
                      <span>Text label verification: ✅ Match with pathology report (Adenocarcinoma)</span>
                    </p>
                    <p className="text-xs text-muted-foreground/70 mt-2">Image source: static asset (histology.png)</p>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">No histology available for this patient.</div>
              )}
              </div>
            </TabsContent>
          </Tabs>
          <Dialog open={showHistologyModal} onOpenChange={setShowHistologyModal}>
            <DialogContent className="max-w-5xl">
              <DialogHeader>
                <DialogTitle>Histology - PAT41377</DialogTitle>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <img
                  src="/histology.png"
                  alt="Expanded histology slide for patient PAT41377"
                  className="w-full h-auto rounded border object-contain"
                />
                <div className="grid gap-2 text-sm">
                  <p className="font-medium">Predicted histology: <span className="text-primary font-semibold">Adenocarcinoma (NSCLC subtype)</span></p>
                  <p>Confidence score: <span className="font-semibold">94%</span></p>
                  <p className="text-green-600">Text label verification: ✅ Match with pathology report (Adenocarcinoma)</p>
                  <p className="text-xs text-muted-foreground mt-2">This expanded view allows closer inspection of morphological features consistent with adenocarcinoma.</p>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      {/* First Row: Notes (1/4) + Viewer (3/4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Clinical Notes Panel */}
        <Card className="lg:col-span-3 h-[560px] flex flex-col overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Clinical Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 overflow-y-auto pr-2">
            <div>
              <h4 className="font-medium mb-2">AI Summary</h4>
              <p className="text-sm text-muted-foreground">{patient.clinicalNotes.summary}</p>
            </div>

            <div>
              <h4 className="font-medium mb-2">TNM Staging</h4>
              <div className="space-y-2">
                <div className="p-2 bg-muted/50 rounded">
                  <p className="text-sm font-medium">T-Stage</p>
                  <p className="text-xs text-muted-foreground">{patient.clinicalNotes.tnmStaging.t}</p>
                </div>
                <div className="p-2 bg-muted/50 rounded">
                  <p className="text-sm font-medium">N-Stage</p>
                  <p className="text-xs text-muted-foreground">{patient.clinicalNotes.tnmStaging.n}</p>
                </div>
                <div className="p-2 bg-muted/50 rounded">
                  <p className="text-sm font-medium">M-Stage</p>
                  <p className="text-xs text-muted-foreground">{patient.clinicalNotes.tnmStaging.m}</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-medium mb-2">Key Findings</h4>
              <ul className="space-y-2">
                {patient.clinicalNotes.keyFindings.map((finding, index) => (
                  <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="w-1 h-1 bg-primary rounded-full mt-2 flex-shrink-0" />
                    <div className="flex-1">
                      <span>{finding.text}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Viewer Panel */}
        <Card className="lg:col-span-9 flex flex-col h-[560px] overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              NIfTI Viewer
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 p-2 h-full overflow-hidden">
            <EnhancedMedicalViewer 
              patientId={patientId}
              seriesId={selectedFile?.seriesId}
              onError={(error) => setError(error)}
            />
          </CardContent>
        </Card>
      </div>

      {/* Second Row: AI Oncology Agent full width */}
      <Card className="mt-2 flex flex-col">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            AI Oncology Agent
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 max-h-[500px] overflow-y-auto">
          <AIChatInterface 
            patientId={patientId}
            patientData={patient}
          />
        </CardContent>
      </Card>
    </div>
  )
}