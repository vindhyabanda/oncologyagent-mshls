"use client"

import { useState, useEffect, Suspense } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Upload, FileText, Brain, Scan, Download, Maximize, X } from "lucide-react"
import { FileUploadArea } from "@/components/file-upload-area"
import { DicomViewer } from "@/components/dicom-viewer"
import { CornerstoneDicomViewer } from "@/components/cornerstone-dicom-viewer"
import { FallbackDicomViewer } from "@/components/fallback-dicom-viewer"
import { SmartDicomViewer } from "@/components/smart-dicom-viewer"
import { ErrorBoundary } from "@/components/error-boundary"

interface PatientStagingWorkspaceProps {
  patientId: string
}

// Mock patient data with file previews (standardized ID format)
const patientData = {
  PAT10001: {
    name: "John Smith",
    age: 67,
    stage: "T2N1M0",
    files: [
      {
        id: 1,
        name: "CT_Chest_Main.dcm",
        type: "DICOM",
        size: "42.7 MB",
        uploadDate: "2024-01-15",
        preview: "/ct-chest-scan-axial-view.jpg",
        path: "CT_1.3.6.1.4.1.14519.5.2.1.4320.7007.113686129632252779806152571225/0abc31c4-215d-4143-9ae0-6650ee1743e3.dcm"
      },
      {
        id: 2,
        name: "CT_Chest_002.dcm",
        type: "DICOM",
        size: "47.3 MB",
        uploadDate: "2024-01-15",
        preview: "/ct-chest-scan-axial-view.jpg",
        path: "CT_1.3.6.1.4.1.14519.5.2.1.4320.7007.113686129632252779806152571225/52a4a5c1-bf9d-483f-8e59-12328bac2ac5.dcm"
      },
      {
        id: 3,
        name: "PET_CT_001.dcm",
        type: "DICOM",
        size: "67.8 MB",
        uploadDate: "2024-01-15",
        preview: "/pet-ct-scan-with-uptake.jpg",
        path: "CT_1.3.6.1.4.1.14519.5.2.1.4320.7007.113686129632252779806152571225/85c9a768-60ad-4d31-ac41-b23a32da7d9e.dcm"
      },
      {
        id: 4,
        name: "Pathology_Report.pdf",
        type: "PDF",
        size: "2.1 MB",
        uploadDate: "2024-01-14",
        preview: "/pathology-report-document.jpg",
      },
      // Add the actual DICOM files from the PAT40121 directory
      {
        id: 5,
        name: "PAT40121-MG-71300000-101.dcm",
        type: "DICOM",
        size: "3.5 MB",
        uploadDate: "2024-09-16",
        preview: "/ct-chest-scan-axial-view.jpg",
        path: "/DICOM files/PAT40121/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-101.dcm"
      },
      {
        id: 6,
        name: "PAT40121-MG-71300000-107.dcm",
        type: "DICOM",
        size: "3.7 MB",
        uploadDate: "2024-09-16",
        preview: "/ct-chest-scan-axial-view.jpg",
        path: "/DICOM files/PAT40121/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-107.dcm"
      },
      {
        id: 7,
        name: "PAT40121-MG-71300000-84.dcm",
        type: "DICOM",
        size: "3.2 MB",
        uploadDate: "2024-09-16",
        preview: "/ct-chest-scan-axial-view.jpg",
        path: "/DICOM files/PAT40121/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-84.dcm"
      },
      {
        id: 8,
        name: "PAT40121-MG-71300000-90.dcm",
        type: "DICOM",
        size: "3.4 MB",
        uploadDate: "2024-09-16",
        preview: "/ct-chest-scan-axial-view.jpg",
        path: "/DICOM files/PAT40121/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-90.dcm"
      }
    ],
    clinicalNotes: {
      summary:
        "67-year-old male with newly diagnosed NSCLC. Primary tumor located in right upper lobe with mediastinal lymph node involvement.",
      tnmStaging: {
        t: "T2 - Tumor >3cm but ≤5cm in greatest dimension",
        n: "N1 - Metastasis in ipsilateral peribronchial and/or ipsilateral hilar lymph nodes",
        m: "M0 - No distant metastasis",
      },
      keyFindings: [
        { text: "Primary tumor measures 4.2cm in right upper lobe", evidenceId: 1 },
        { text: "Enlarged right hilar lymph nodes (largest 2.1cm)", evidenceId: 1 },
        { text: "No evidence of distant metastases", evidenceId: 3 },
        { text: "Pleural surfaces appear intact", evidenceId: 2 },
      ],
    },
  },
}

export function PatientStagingWorkspace({ patientId }: PatientStagingWorkspaceProps) {
  const [showUpload, setShowUpload] = useState(false)
  const [selectedFile, setSelectedFile] = useState<any>(null)
  const [expandedViewer, setExpandedViewer] = useState(false)
  const [filePreviewDialog, setFilePreviewDialog] = useState<any>(null)

  const patient = patientData[patientId as keyof typeof patientData] || patientData.PAT10001

  useEffect(() => {
    const firstDcmFile = patient.files.find((file) => file.type === "DICOM")
    if (firstDcmFile && !selectedFile) {
      setSelectedFile(firstDcmFile)
    }
  }, [patient.files, selectedFile])

  const handleFileUpload = (files: File[]) => {
    console.log("[v0] Files uploaded:", files)
    setShowUpload(false)
  }

  const handleFileSelect = (file: any) => {
    setSelectedFile(file)
    if (file.type !== "DICOM") {
      console.log("[v0] Non-DICOM file selected, not showing in scan viewer")
    }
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
            <Button onClick={() => setShowUpload(!showUpload)} className="gap-2">
              <Upload className="h-4 w-4" />
              Upload Files
            </Button>
          </div>
        </CardHeader>
        {showUpload && (
          <CardContent>
            <FileUploadArea onFilesUploaded={handleFileUpload} />
          </CardContent>
        )}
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {patient.files.map((file) => (
              <div
                key={file.id}
                className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                  selectedFile?.id === file.id ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted/50"
                }`}
                onClick={() => handleFileSelect(file)}
              >
                <div className="flex items-start gap-3">
                  <img
                    src={file.preview || "/placeholder.svg"}
                    alt={`Preview of ${file.name}`}
                    className="w-16 h-16 object-cover rounded border"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium truncate">{file.name}</p>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            setFilePreviewDialog(file)
                          }}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Download className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {file.type} • {file.size}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Uploaded: {file.uploadDate}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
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
                {patient.clinicalNotes.keyFindings.map((finding, index) => {
                  const evidenceFile = patient.files.find((f) => f.id === finding.evidenceId)
                  return (
                    <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="w-1 h-1 bg-primary rounded-full mt-2 flex-shrink-0" />
                      <div className="flex-1">
                        <span>{finding.text}</span>
                        {evidenceFile && (
                          <div className="mt-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-auto p-1 text-xs text-primary hover:text-primary/80"
                              onClick={() => {
                                setSelectedFile(evidenceFile)
                              }}
                            >
                              📋 Referenced in: {evidenceFile.name}
                            </Button>
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Scan Viewer Panel */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Scan className="h-5 w-5" />
                DICOM Viewer
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => setExpandedViewer(true)} className="gap-2">
                <Maximize className="h-4 w-4" />
                Expand
              </Button>
            </div>
          </CardHeader>
          <CardContent className="h-[500px] p-0">
            {selectedFile?.type === "DICOM" ? (
              <SmartDicomViewer 
                selectedFile={selectedFile?.path}
                dicomFilesPath="/DICOM files/PAT40121"
              />
            ) : (
              <div className="flex items-center justify-center h-full bg-muted text-muted-foreground">
                <div className="text-center">
                  <Scan className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Select a DICOM file from Evidence to view</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Enhanced DICOM Viewer Dialog */}
      <Dialog open={expandedViewer} onOpenChange={setExpandedViewer}>
        <DialogContent className="max-w-[100vw] w-[100vw] max-h-[100vh] h-[100vh] p-0 m-0 rounded-none border-0">
          <SmartDicomViewer 
            selectedFile={selectedFile?.type === "DICOM" ? selectedFile?.path : undefined}
            dicomFilesPath="/DICOM files/PAT40121"
            onClose={() => setExpandedViewer(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!filePreviewDialog} onOpenChange={() => setFilePreviewDialog(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{filePreviewDialog?.name}</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center p-8">
            {filePreviewDialog?.type === "DICOM" ? (
              <SmartDicomViewer 
                selectedFile={filePreviewDialog?.path}
                dicomFilesPath="/DICOM files/PAT40121"
              />
            ) : (
              <div className="text-center">
                <img
                  src={filePreviewDialog?.preview || "/placeholder.svg"}
                  alt={`Preview of ${filePreviewDialog?.name}`}
                  className="max-w-full max-h-96 object-contain mx-auto"
                />
                <p className="text-sm text-muted-foreground mt-4">
                  {filePreviewDialog?.type} • {filePreviewDialog?.size}
                </p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
