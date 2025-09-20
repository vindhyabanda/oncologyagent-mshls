"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { ImageViewer } from "@/components/image-viewer"
import { EvidencePanel } from "@/components/evidence-panel"
import { StagingExtraction } from "@/components/staging-extraction"
import { ImageIcon, Brain, Microscope, Activity, FileText } from "lucide-react"

// Mock patient data for staging (standardized patient ID format)
const currentPatient = {
  id: "PAT10001",
  name: "John Smith",
  age: 67,
  diagnosis: "Non-Small Cell Lung Cancer",
  files: [
    { id: 1, name: "CT_Chest_2024-01-15.dcm", type: "radiology", size: "45.2 MB" },
    { id: 2, name: "Pathology_Report_2024-01-14.pdf", type: "pathology", size: "2.1 MB" },
    { id: 3, name: "PET_Scan_2024-01-13.dcm", type: "radiology", size: "78.5 MB" },
    { id: 4, name: "Biopsy_Results_2024-01-12.pdf", type: "pathology", size: "1.8 MB" },
  ],
}

export function StagingWorkspace() {
  const [selectedFile, setSelectedFile] = useState(currentPatient.files[0])
  const [activeTab, setActiveTab] = useState("extraction")

  const getFileIcon = (type: string) => {
    switch (type) {
      case "radiology":
        return <ImageIcon className="h-4 w-4" />
      case "pathology":
        return <Microscope className="h-4 w-4" />
      default:
        return <FileText className="h-4 w-4" />
    }
  }

  return (
    <div className="space-y-6">
      {/* Patient Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Staging Workspace - {currentPatient.name}
              </CardTitle>
              <CardDescription>
                Patient ID: {currentPatient.id} | {currentPatient.diagnosis} | Age: {currentPatient.age}
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-sm">
              Active Case
            </Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* File List Sidebar */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Patient Files</CardTitle>
            <CardDescription>{currentPatient.files.length} files available</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[400px]">
              <div className="space-y-2">
                {currentPatient.files.map((file) => (
                  <div
                    key={file.id}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedFile.id === file.id ? "bg-primary/10 border-primary" : "hover:bg-muted/50"
                    }`}
                    onClick={() => setSelectedFile(file)}
                  >
                    <div className="flex items-start gap-2">
                      {getFileIcon(file.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">{file.size}</p>
                        <Badge variant="secondary" className="text-xs mt-1">
                          {file.type}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Main Content Area */}
        <div className="lg:col-span-3">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="extraction" className="gap-2">
                <Brain className="h-4 w-4" />
                AI Extraction
              </TabsTrigger>
              <TabsTrigger value="viewer" className="gap-2">
                <ImageIcon className="h-4 w-4" />
                Image Viewer
              </TabsTrigger>
              <TabsTrigger value="evidence" className="gap-2">
                <FileText className="h-4 w-4" />
                Evidence
              </TabsTrigger>
            </TabsList>

            <TabsContent value="extraction" className="space-y-4">
              <StagingExtraction selectedFile={selectedFile} />
            </TabsContent>

            <TabsContent value="viewer" className="space-y-4">
              <ImageViewer selectedFile={selectedFile} />
            </TabsContent>

            <TabsContent value="evidence" className="space-y-4">
              <EvidencePanel patientId={currentPatient.id} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
