"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ZoomIn, ZoomOut, RotateCw, Download, Maximize } from "lucide-react"

interface ImageViewerProps {
  selectedFile: {
    id: number
    name: string
    type: string
    size: string
  }
}

export function ImageViewer({ selectedFile }: ImageViewerProps) {
  const [zoom, setZoom] = useState(100)
  const [rotation, setRotation] = useState(0)

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 25, 400))
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 25, 25))
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360)

  // Mock image - in real app this would be the actual medical image
  const isRadiologyFile = selectedFile.type === "radiology"

  return (
    <div className="space-y-6">
      {/* Viewer Controls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">Medical Image Viewer</CardTitle>
              <CardDescription>
                {selectedFile.name} - {selectedFile.size}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={isRadiologyFile ? "default" : "secondary"}>{selectedFile.type}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleZoomOut} className="gap-2 bg-transparent">
              <ZoomOut className="h-4 w-4" />
              Zoom Out
            </Button>
            <Button variant="outline" size="sm" onClick={handleZoomIn} className="gap-2 bg-transparent">
              <ZoomIn className="h-4 w-4" />
              Zoom In
            </Button>
            <Button variant="outline" size="sm" onClick={handleRotate} className="gap-2 bg-transparent">
              <RotateCw className="h-4 w-4" />
              Rotate
            </Button>
            <Button variant="outline" size="sm" className="gap-2 bg-transparent">
              <Maximize className="h-4 w-4" />
              Fullscreen
            </Button>
            <Button variant="outline" size="sm" className="gap-2 bg-transparent">
              <Download className="h-4 w-4" />
              Download
            </Button>
            <div className="ml-auto text-sm text-muted-foreground">Zoom: {zoom}%</div>
          </div>
        </CardContent>
      </Card>

      {/* Image Display Area */}
      <Card>
        <CardContent className="p-6">
          <div className="bg-black rounded-lg overflow-hidden min-h-[500px] flex items-center justify-center">
            {isRadiologyFile ? (
              <div
                className="transition-transform duration-200 ease-in-out"
                style={{
                  transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                  transformOrigin: "center",
                }}
              >
                {/* Mock medical image placeholder */}
                <div className="w-96 h-96 bg-gradient-to-br from-gray-800 to-gray-600 rounded-lg flex items-center justify-center">
                  <div className="text-center text-white">
                    <div className="text-6xl mb-4">🫁</div>
                    <div className="text-lg font-medium">CT Chest Scan</div>
                    <div className="text-sm opacity-75">Axial View - Slice 45/120</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center text-white">
                <div className="text-6xl mb-4">📄</div>
                <div className="text-lg font-medium">Pathology Report</div>
                <div className="text-sm opacity-75">PDF Document</div>
                <Button variant="secondary" className="mt-4">
                  Open Document
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Image Metadata */}
      {isRadiologyFile && (
        <Card>
          <CardHeader>
            <CardTitle>Image Metadata</CardTitle>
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
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
