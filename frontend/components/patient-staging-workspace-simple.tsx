"use client"

import { useState, useEffect, Suspense } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Upload, FileText, Brain, Scan, Download, Maximize, X } from "lucide-react"
import { LocalDicomViewer } from "@/components/local-dicom-viewer"
import { AIChatInterface } from "@/components/ai-chat-interface"
import { dicomFileService, DicomFile } from "@/lib/dicom-file-service"

interface PatientStagingWorkspaceProps {
  patientId: string
}

// Mock clinical data - we'll keep this for now
const clinicalData = {
  P001: {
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
    name: "Patient PAT40121",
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
  const [selectedFile, setSelectedFile] = useState<DicomFile | null>(null)
  const [dicomFiles, setDicomFiles] = useState<DicomFile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const patient = clinicalData[patientId as keyof typeof clinicalData] || clinicalData.P001

  // Load DICOM files for the patient
  useEffect(() => {
    const loadDicomFiles = async () => {
      try {
        setLoading(true)
        setError(null)
        
        console.log(`Loading DICOM files for patient: ${patientId}`)
        const files = await dicomFileService.getFilesByPatient(patientId)
        console.log(`Found ${files.length} DICOM files:`, files)
        
        setDicomFiles(files)
        
        // Auto-select first file if available
        if (files.length > 0 && !selectedFile) {
          setSelectedFile(files[0])
          console.log(`Auto-selected first file: ${files[0].name}`)
        }
      } catch (err: any) {
        console.error('Error loading DICOM files:', err)
        setError(`Failed to load DICOM files: ${err.message}`)
      } finally {
        setLoading(false)
      }
    }

    loadDicomFiles()
  }, [patientId, selectedFile])

  const handleFileSelect = (file: DicomFile) => {
    console.log(`Selected file: ${file.name}`)
    setSelectedFile(file)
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

      {/* Evidence Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Evidence
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground mb-4">All uploaded files for {patient.name}</div>

          {loading && (
            <div className="flex items-center justify-center p-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                <p className="text-sm text-muted-foreground">Loading DICOM files...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-4 border border-destructive rounded-lg">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {!loading && !error && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dicomFiles.map((file) => (
                <div
                  key={file.id}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    selectedFile?.id === file.id ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted/50"
                  }`}
                  onClick={() => handleFileSelect(file)}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-16 bg-muted rounded border flex items-center justify-center">
                      <FileText className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {file.modality || 'DICOM'} • {file.size || 'Unknown size'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Patient: {file.patientId}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              
              {dicomFiles.length === 0 && !loading && (
                <div className="col-span-full text-center p-8">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-muted-foreground">No DICOM files found for patient {patientId}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Make sure DICOM files are placed in the frontend/DICOM files directory
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[600px]">
        {/* Clinical Notes Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Clinical Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 overflow-y-auto">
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
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scan className="h-5 w-5" />
              DICOM Viewer
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[500px] p-0">
            {selectedFile ? (
              <LocalDicomViewer 
                patientId={patientId}
                selectedFile={selectedFile.path}
              />
            ) : (
              <div className="flex items-center justify-center h-full bg-muted text-muted-foreground">
                <div className="text-center">
                  <Scan className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Select a DICOM file from Evidence to view</p>
                  <p className="text-xs mt-2">
                    {dicomFiles.length > 0 
                      ? `${dicomFiles.length} DICOM files available` 
                      : 'No DICOM files found'
                    }
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* AI Chat Interface */}
      <Card>
        <CardContent className="p-4">
          <AIChatInterface 
            patientId={patientId}
            patientData={patient}
          />
        </CardContent>
      </Card>
    </div>
  )
}