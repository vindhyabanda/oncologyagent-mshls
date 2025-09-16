"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ZoomIn, ZoomOut, RotateCw, Download, Maximize } from "lucide-react"
import { CornerstoneDicomViewer } from "@/components/cornerstone-dicom-viewer"

interface ImageViewerProps {
  selectedFile: {
    id: number
    name: string
    type: string
    size: string
    path?: string
  }
}

export function ImageViewer({ selectedFile }: ImageViewerProps) {
  const [showFullMetadata, setShowFullMetadata] = useState(false)

  // Check if this is a radiology/DICOM file
  const isRadiologyFile = selectedFile?.type === "radiology" || selectedFile?.type === "DICOM"

  return (
    <div className="space-y-6">
      {/* Viewer Controls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">DICOM Image Viewer</CardTitle>
              <CardDescription>
                {selectedFile?.name} - {selectedFile?.size}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={isRadiologyFile ? "default" : "secondary"}>{selectedFile?.type}</Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Image Display Area */}
      <Card className="min-h-[500px]">
        <CardContent className="p-0 h-[500px]">
          {isRadiologyFile ? (
            <CornerstoneDicomViewer
              selectedFile={selectedFile?.path}
              dicomFilesPath="/DICOM files/PAT40121"
            />
          ) : (
            <div className="bg-black rounded-lg overflow-hidden min-h-[500px] flex items-center justify-center">
              <div className="text-center text-white">
                <div className="text-6xl mb-4">📄</div>
                <div className="text-lg font-medium">Pathology Report</div>
                <div className="text-sm opacity-75">PDF Document</div>
                <Button variant="secondary" className="mt-4">
                  Open Document
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Image Metadata */}
      {isRadiologyFile && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base">Image Metadata</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setShowFullMetadata(!showFullMetadata)}>
              {showFullMetadata ? "Show Less" : "Show All Metadata"}
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="font-medium text-muted-foreground">Modality</div>
                <div>CT</div>
              </div>
              <div>
                <div className="font-medium text-muted-foreground">Study Date</div>
                <div>2024-01-15</div>
              </div>
              <div>
                <div className="font-medium text-muted-foreground">Slice Thickness</div>
                <div>1.25 mm</div>
              </div>
              <div>
                <div className="font-medium text-muted-foreground">Matrix Size</div>
                <div>512 x 512</div>
              </div>
              
              {showFullMetadata && (
                <>
                  <div>
                    <div className="font-medium text-muted-foreground">Pixel Spacing</div>
                    <div>0.68 x 0.68 mm</div>
                  </div>
                  <div>
                    <div className="font-medium text-muted-foreground">Window Center</div>
                    <div>40 HU</div>
                  </div>
                  <div>
                    <div className="font-medium text-muted-foreground">Window Width</div>
                    <div>400 HU</div>
                  </div>
                  <div>
                    <div className="font-medium text-muted-foreground">Contrast</div>
                    <div>Yes</div>
                  </div>
                  <div>
                    <div className="font-medium text-muted-foreground">Patient Position</div>
                    <div>HFS</div>
                  </div>
                  <div>
                    <div className="font-medium text-muted-foreground">Acquisition Date</div>
                    <div>2024-01-15</div>
                  </div>
                  <div>
                    <div className="font-medium text-muted-foreground">Image Type</div>
                    <div>ORIGINAL\\PRIMARY\\AXIAL</div>
                  </div>
                  <div>
                    <div className="font-medium text-muted-foreground">KVP</div>
                    <div>120</div>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
