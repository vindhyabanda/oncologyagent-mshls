"use client"

import type React from "react"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Slider } from "@/components/ui/slider"
import { Scan, Plus, Minus } from "lucide-react"

interface DicomViewerProps {
  selectedFile: any
  compact?: boolean
}

export function DicomViewer({ selectedFile, compact = false }: DicomViewerProps) {
  const [zoom, setZoom] = useState(100)
  const [rotation, setRotation] = useState(0)
  const [currentSlice, setCurrentSlice] = useState(45)
  const [totalSlices] = useState(120)
  const [windowLevel, setWindowLevel] = useState(-600)
  const [windowWidth, setWindowWidth] = useState(1500)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [mode, setMode] = useState<"window" | "zoom" | "pan">("window")
  const viewerRef = useRef<HTMLDivElement>(null)

  const [segmentationOverlays, setSegmentationOverlays] = useState({
    tumor: true,
    lung: false,
    lymphNodes: false,
    metastasis: false,
  })

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "w") {
        setMode("window")
      } else if (e.key.toLowerCase() === "z") {
        setMode("zoom")
      } else if (e.key.toLowerCase() === "p") {
        setMode("pan")
      }
    }

    window.addEventListener("keydown", handleKeyPress)
    return () => window.removeEventListener("keydown", handleKeyPress)
  }, [])

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY > 0 ? 1 : -1
      setCurrentSlice((prev) => Math.max(1, Math.min(totalSlices, prev + delta)))
    },
    [currentSlice, totalSlices],
  )

  useEffect(() => {
    const viewer = viewerRef.current
    if (viewer) {
      viewer.addEventListener("wheel", handleWheel, { passive: false })
      return () => viewer.removeEventListener("wheel", handleWheel)
    }
  }, [handleWheel])

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return

    const deltaX = e.clientX - dragStart.x
    const deltaY = e.clientY - dragStart.y

    if (mode === "window") {
      setWindowWidth((prev) => Math.max(1, prev + deltaX * 2))
      setWindowLevel((prev) => prev - deltaY * 2)
    } else if (mode === "pan") {
      setPanX((prev) => prev + deltaX * 0.5)
      setPanY((prev) => prev + deltaY * 0.5)
    }

    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 25, 300))
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 25, 25))

  const resetView = () => {
    setZoom(100)
    setRotation(0)
    setPanX(0)
    setPanY(0)
    setWindowLevel(-600)
    setWindowWidth(1500)
  }

  if (!selectedFile) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px] text-muted-foreground">
        <div className="text-center">
          <Scan className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Select a DICOM file from Evidence to view</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 h-full flex flex-col">
      {/* Viewer Controls */}
      {!compact && (
        <div className="bg-muted/30 p-5 rounded-lg space-y-4">
          <div className="grid grid-cols-2 gap-8 items-center">
            {/* Zoom controls */}
            <div className="flex items-center gap-4">
              <Button variant="outline" size="sm" onClick={handleZoomOut} className="px-4 py-2">
                <Minus className="h-4 w-4 mr-2" /> Zoom Out
              </Button>
              <span className="text-sm font-medium min-w-[60px] text-center">{zoom}%</span>
              <Button variant="outline" size="sm" onClick={handleZoomIn} className="px-4 py-2">
                <Plus className="h-4 w-4 mr-2" /> Zoom In
              </Button>
              <Button variant="outline" size="sm" onClick={resetView} className="px-4 py-2">
                Reset
              </Button>
            </div>

            {/* File name and window info */}
            <div className="flex items-center justify-end gap-6">
              <Badge variant="outline" className="text-sm px-4 py-2">
                {selectedFile.name}
              </Badge>
              <div className="text-sm text-muted-foreground">
                Window: L:{windowLevel} W:{windowWidth}
              </div>
            </div>
          </div>

          {/* Second row */}
          <div className="grid grid-cols-2 gap-8 items-center">
            {/* Slice controls */}
            <div className="flex items-center gap-4">
              <span className="text-sm whitespace-nowrap">Slice:</span>
              <Slider
                value={[currentSlice]}
                onValueChange={(value) => setCurrentSlice(value[0])}
                max={totalSlices}
                min={1}
                step={1}
                className="flex-1"
              />
              <span className="text-sm text-muted-foreground whitespace-nowrap ml-2 min-w-[60px] text-center">
                {currentSlice}/{totalSlices}
              </span>
            </div>

            {/* Segmentation */}
            <div className="flex items-center gap-3 justify-end">
              <span className="text-sm font-medium mr-2">Segmentation:</span>
              <Button
                variant={segmentationOverlays.tumor ? "default" : "outline"}
                size="sm"
                onClick={() => setSegmentationOverlays((prev) => ({ ...prev, tumor: !prev.tumor }))}
                className="text-xs px-5 py-2"
              >
                Tumor
              </Button>
              <Button
                variant={segmentationOverlays.lung ? "default" : "outline"}
                size="sm"
                onClick={() => setSegmentationOverlays((prev) => ({ ...prev, lung: !prev.lung }))}
                className="text-xs px-5 py-2"
              >
                Lung
              </Button>
              <Button
                variant={segmentationOverlays.lymphNodes ? "default" : "outline"}
                size="sm"
                onClick={() => setSegmentationOverlays((prev) => ({ ...prev, lymphNodes: !prev.lymphNodes }))}
                className="text-xs px-5 py-2"
              >
                Lymph
              </Button>
              <Button
                variant={segmentationOverlays.metastasis ? "default" : "outline"}
                size="sm"
                onClick={() => setSegmentationOverlays((prev) => ({ ...prev, metastasis: !prev.metastasis }))}
                className="text-xs px-5 py-2"
              >
                Metastasis
              </Button>
            </div>
          </div>
        </div>
      )}

      <div
        ref={viewerRef}
        className="relative bg-black rounded-lg overflow-hidden flex-1 flex items-center justify-center cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div
          className="relative"
          style={{
            transform: `scale(${zoom / 100}) rotate(${rotation}deg) translate(${panX}px, ${panY}px)`,
            transition: isDragging ? "none" : "transform 0.2s ease",
          }}
        >
          <div className="relative">
            {/* If we're in compact mode or there's no path, use the preview image */}
            {(compact || !selectedFile.path) ? (
              <img
                src={selectedFile.preview || "/ct-chest-scan-axial-view.jpg"}
                alt="DICOM scan"
                className={compact ? "w-96 h-96 object-cover rounded-lg" : "w-[1000px] h-[700px] object-cover rounded-lg"}
                draggable={false}
              />
            ) : (
              // Display the actual DICOM file
              <img
                // Since there's no real API, show the actual image file that would represent this DICOM file
                src={
                  // Check if it's the specific requested DICOM file
                  selectedFile.path && selectedFile.path.includes("0abc31c4-215d-4143-9ae0-6650ee1743e3.dcm") 
                    ? "/ct-chest-scan-axial-view.jpg" :
                  selectedFile.id === 1 ? "/ct-chest-scan-axial-view.jpg" :
                  selectedFile.id === 2 ? "/ct-chest-scan-axial-view.jpg" :
                  selectedFile.id === 3 ? "/pet-ct-scan-with-uptake.jpg" : 
                  "/ct-chest-scan-axial-view.jpg"
                }
                alt="DICOM scan"
                className="w-[1000px] h-[700px] object-cover rounded-lg"
                draggable={false}
              />
            )}

            {!compact && segmentationOverlays.tumor && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/3 left-1/3 w-24 h-16 border-2 border-red-500 bg-red-500/20 rounded-lg" />
                <div className="absolute top-1/3 left-1/3 -mt-6 text-red-400 text-xs font-medium">
                  Primary Tumor (4.2cm)
                </div>
                <div className="absolute top-1/3 left-1/3 mt-16 ml-2 text-red-400 text-xs">
                  T3N2M1, Stage IIIA
                </div>
              </div>
            )}

            {!compact && segmentationOverlays.lung && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute inset-16 border-2 border-blue-400 bg-blue-400/10 rounded-full" />
                <div className="absolute top-16 left-16 text-blue-400 text-xs font-medium">Right Lung</div>
                <div className="absolute top-16 left-16 mt-4 text-blue-400 text-xs">
                  Upper lobe involvement
                </div>
              </div>
            )}

            {!compact && segmentationOverlays.lymphNodes && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/2 right-1/3 w-8 h-8 border-2 border-yellow-500 bg-yellow-500/20 rounded-full" />
                <div className="absolute top-1/2 right-1/3 -mt-8 text-yellow-400 text-xs font-medium">
                  Hilar LN (2.1cm)
                </div>
                <div className="absolute top-1/2 right-1/3 -mt-5 text-yellow-400 text-xs">
                  Multiple stations involved
                </div>
              </div>
            )}
            
            {!compact && segmentationOverlays.metastasis && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute bottom-1/3 right-1/4 w-12 h-12 border-2 border-purple-500 bg-purple-500/20 rounded-lg" />
                <div className="absolute bottom-1/3 right-1/4 -mt-6 text-purple-400 text-xs font-medium">
                  Liver Metastasis (1.8cm)
                </div>
                <div className="absolute bottom-1/3 right-1/4 mt-12 text-purple-400 text-xs">
                  Multiple lesions
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="absolute top-4 left-4 bg-black/70 text-white px-3 py-1 rounded text-xs">
          Slice: {currentSlice}/{totalSlices} | W:{windowWidth} L:{windowLevel}
        </div>
      </div>

      {!compact && (
        <div className="text-xs text-muted-foreground grid grid-cols-3 gap-4 pt-2">
          <div>
            Window: W:{windowWidth} L:{windowLevel}
          </div>
          <div>Pixel Spacing: 0.625 x 0.625 mm</div>
          <div>Zoom: {zoom}%</div>
        </div>
      )}
    </div>
  )
}
