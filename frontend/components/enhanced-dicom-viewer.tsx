"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { ZoomIn, ZoomOut, RotateCw, RotateCcw, Maximize2, Minus, Plus, ChevronLeft, ChevronRight, Info } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

interface EnhancedDicomViewerProps {
  selectedFile: any
  onClose?: () => void
}

export function EnhancedDicomViewer({ selectedFile, onClose }: EnhancedDicomViewerProps) {
  const [zoom, setZoom] = useState(100)
  const [rotation, setRotation] = useState(0)
  const [currentSlice, setCurrentSlice] = useState(45)
  const [totalSlices, setTotalSlices] = useState(130)
  const [windowLevel, setWindowLevel] = useState(40)
  const [windowWidth, setWindowWidth] = useState(400)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 })
  const [viewMode, setViewMode] = useState<"single" | "grid">("single")
  const [showHounsfield, setShowHounsfield] = useState(false)
  const [showRuler, setShowRuler] = useState(false)
  const [brightness, setBrightness] = useState(0)
  const [contrast, setContrast] = useState(0)
  const viewerRef = useRef<HTMLDivElement>(null)

  // Segmentation overlays
  const [segmentationOverlays, setSegmentationOverlays] = useState({
    tumor: false,
    lung: false,
    lymphNodes: false,
    metastasis: false,
  })

  // Segmentation descriptions
  const segmentationDescriptions = {
    tumor: "Primary Tumor: T3N2M1, Stage IIIA. Tumor in the right upper lobe, measuring 4.2cm. Shows moderate FDG uptake on PET with SUV max of 8.4. May be invading adjacent structures.",
    lung: "Lung Segmentation: Upper lobe involvement with limited expansion during respiration. Surrounding tissue shows ground-glass opacities with possible early-stage fibrosis.",
    lymphNodes: "Lymph Nodes: Multiple stations involved, including hilar and mediastinal nodes. Largest measuring 2.1cm with SUV max of 6.2 on PET. Consistent with nodal metastasis.",
    metastasis: "Metastasis: Multiple liver lesions detected, largest measuring 1.8cm. Also shows osseous involvement in T10 vertebra. Confirms M1 status in TNM staging."
  }

  // For demonstration, we'll use a sample DICOM file
  const dicomFile = selectedFile?.path || "CT_1.3.6.1.4.1.14519.5.2.1.4320.7007.113686129632252779806152571225/0abc31c4-215d-4143-9ae0-6650ee1743e3.dcm"

  useEffect(() => {
    // Simulate loading DICOM metadata
    if (selectedFile) {
      // For demo: Different files have different total slices
      setTotalSlices(selectedFile.id === 1 ? 120 : selectedFile.id === 2 ? 130 : 110)
      setCurrentSlice(Math.floor(totalSlices / 2)) // Set to middle slice
    }
  }, [selectedFile, totalSlices])

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 10, 300))
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 10, 30))
  
  const handleRotateClockwise = () => setRotation((prev) => (prev + 90) % 360)
  const handleRotateCounterClockwise = () => setRotation((prev) => (prev - 90 + 360) % 360)
  
  const handleReset = () => {
    setZoom(100)
    setRotation(0)
    setPanPosition({ x: 0, y: 0 })
    setBrightness(0)
    setContrast(0)
    setWindowLevel(40)
    setWindowWidth(400)
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return

    const deltaX = e.clientX - dragStart.x
    const deltaY = e.clientY - dragStart.y

    // Pan the image
    setPanPosition({
      x: panPosition.x + deltaX * 0.5,
      y: panPosition.y + deltaY * 0.5,
    })

    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleNextSlice = () => {
    if (currentSlice < totalSlices) {
      setCurrentSlice((prev) => prev + 1)
    }
  }

  const handlePreviousSlice = () => {
    if (currentSlice > 1) {
      setCurrentSlice((prev) => prev - 1)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowRight":
        handleNextSlice()
        break
      case "ArrowLeft":
        handlePreviousSlice()
        break
      case "ArrowUp":
        handleZoomIn()
        break
      case "ArrowDown":
        handleZoomOut()
        break
      case "r":
        handleRotateClockwise()
        break
      case "R":
        handleRotateCounterClockwise()
        break
      case "h":
        setShowHounsfield(!showHounsfield)
        break
      case "Escape":
        onClose?.()
        break
      default:
        break
    }
  }

  // Function to toggle segmentation overlay
  const toggleSegmentation = (type: keyof typeof segmentationOverlays) => {
    setSegmentationOverlays(prev => ({
      ...prev,
      [type]: !prev[type]
    }))
  }

  // Function to determine which image to show based on the file and slice
  const getDicomImageSrc = () => {
    // In a real implementation, this would call an API to render the DICOM file
    // Check if we're using the specific requested DICOM file
    if (selectedFile?.path && selectedFile.path.includes("0abc31c4-215d-4143-9ae0-6650ee1743e3.dcm")) {
      return "/ct-chest-scan-axial-view.jpg";
    }
    
    // For other files, use appropriate images based on file type
    if (selectedFile?.id === 3) {
      return "/pet-ct-scan-with-uptake.jpg";
    }
    
    // Default to CT chest scan
    return "/ct-chest-scan-axial-view.jpg";
  }

  return (
    <div 
      className="flex flex-col h-full select-none" 
      tabIndex={0} 
      onKeyDown={handleKeyDown}
    >
      {/* Top toolbar */}
      <div className="bg-background border-b flex items-center justify-between p-3 gap-4">
        <div className="flex items-center gap-3">
          <span className="font-medium text-sm">
            {selectedFile?.name || "DICOM Viewer - 0abc31c4-215d-4143-9ae0-6650ee1743e3.dcm"}
          </span>
          <span className="text-xs text-muted-foreground">
            Slice: {currentSlice}/{totalSlices}
          </span>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={handlePreviousSlice} disabled={currentSlice <= 1}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Slider
              value={[currentSlice]}
              onValueChange={(values) => setCurrentSlice(values[0])}
              max={totalSlices}
              min={1}
              step={1}
              className="w-[200px]"
            />
            <Button variant="ghost" size="icon" onClick={handleNextSlice} disabled={currentSlice >= totalSlices}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={handleZoomOut}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-xs w-12 text-center">{zoom}%</span>
            <Button variant="ghost" size="icon" onClick={handleZoomIn}>
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={handleRotateCounterClockwise}>
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleRotateClockwise}>
              <RotateCw className="h-4 w-4" />
            </Button>
          </div>
          
          <Button variant="ghost" size="icon" onClick={handleReset}>
            <Maximize2 className="h-4 w-4" />
          </Button>
          
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose}>
              ✕
            </Button>
          )}
        </div>
      </div>
      
      {/* Main viewer area */}
      <div className="flex-1 relative bg-black overflow-hidden">
        <div
          ref={viewerRef}
          className="absolute inset-0 flex items-center justify-center cursor-grab"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div
            style={{
              transform: `translate(${panPosition.x}px, ${panPosition.y}px) scale(${zoom / 100}) rotate(${rotation}deg)`,
              transition: isDragging ? "none" : "transform 0.1s ease",
              filter: `brightness(${100 + brightness}%) contrast(${100 + contrast}%)`,
            }}
          >
            <div className="relative">
              <img
                src={getDicomImageSrc()}
                alt="DICOM Scan"
                className="max-h-[90vh] max-w-[90vw] object-contain"
                draggable={false}
              />
              
              {/* Segmentation overlays */}
              {segmentationOverlays.tumor && (
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute top-1/3 left-1/3 w-28 h-20 border-2 border-red-500 bg-red-500/20 rounded-lg">
                    <div className="absolute -top-6 -left-2 text-red-400 text-xs font-medium">
                      Primary Tumor (4.2cm)
                    </div>
                    <div className="absolute top-20 -left-2 text-red-400 text-xs">
                      T3N2M1, Stage IIIA
                    </div>
                  </div>
                </div>
              )}
              
              {segmentationOverlays.lung && (
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute inset-20 border-2 border-blue-400 bg-blue-400/10 rounded-full">
                    <div className="absolute top-4 left-4 text-blue-400 text-xs font-medium">
                      Right Lung
                    </div>
                    <div className="absolute top-10 left-4 text-blue-400 text-xs">
                      Upper lobe involvement
                    </div>
                  </div>
                </div>
              )}
              
              {segmentationOverlays.lymphNodes && (
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute top-1/2 right-1/3 w-10 h-10 border-2 border-yellow-500 bg-yellow-500/20 rounded-full">
                    <div className="absolute -top-6 -left-4 text-yellow-400 text-xs font-medium">
                      Hilar LN (2.1cm)
                    </div>
                    <div className="absolute top-10 -left-4 text-yellow-400 text-xs">
                      Multiple stations involved
                    </div>
                  </div>
                </div>
              )}
              
              {segmentationOverlays.metastasis && (
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute bottom-1/3 right-1/4 w-12 h-12 border-2 border-purple-500 bg-purple-500/20 rounded-lg">
                    <div className="absolute -top-6 -left-2 text-purple-400 text-xs font-medium">
                      Liver Metastasis (1.8cm)
                    </div>
                    <div className="absolute top-12 -left-2 text-purple-400 text-xs">
                      Multiple lesions
                    </div>
                  </div>
                </div>
              )}
              
              {/* Optional ruler overlay */}
              {showRuler && (
                <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-yellow-500 opacity-50" />
              )}
            </div>
          </div>
        </div>
        
        {/* HUD overlay */}
        <div className="absolute bottom-4 left-4 text-white text-xs bg-black/50 px-3 py-2 rounded-md">
          <div>Window: L:{windowLevel} W:{windowWidth}</div>
          {showHounsfield && (
            <div className="mt-1">Hounsfield: 65 HU</div>
          )}
        </div>
      </div>
      
      {/* Bottom toolbar */}
      <div className="bg-background border-t p-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs">Brightness</span>
            <div className="flex items-center gap-1">
              <Minus className="h-3 w-3" />
              <Slider
                value={[brightness]}
                onValueChange={(values) => setBrightness(values[0])}
                min={-50}
                max={50}
                step={1}
                className="w-[100px]"
              />
              <Plus className="h-3 w-3" />
            </div>
          </div>
          
          <div className="flex flex-col gap-1">
            <span className="text-xs">Contrast</span>
            <div className="flex items-center gap-1">
              <Minus className="h-3 w-3" />
              <Slider
                value={[contrast]}
                onValueChange={(values) => setContrast(values[0])}
                min={-50}
                max={50}
                step={1}
                className="w-[100px]"
              />
              <Plus className="h-3 w-3" />
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <TooltipProvider delayDuration={300}>
            {/* Segmentation buttons with tooltips */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => toggleSegmentation("tumor")}
                  className={segmentationOverlays.tumor ? "bg-accent" : ""}
                >
                  Tumor
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-md">
                <p>{segmentationDescriptions.tumor}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => toggleSegmentation("lung")}
                  className={segmentationOverlays.lung ? "bg-accent" : ""}
                >
                  Lung
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-md">
                <p>{segmentationDescriptions.lung}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => toggleSegmentation("lymphNodes")}
                  className={segmentationOverlays.lymphNodes ? "bg-accent" : ""}
                >
                  Lymph
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-md">
                <p>{segmentationDescriptions.lymphNodes}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => toggleSegmentation("metastasis")}
                  className={segmentationOverlays.metastasis ? "bg-accent" : ""}
                >
                  Metastasis
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-md">
                <p>{segmentationDescriptions.metastasis}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowHounsfield(!showHounsfield)}
                  className={showHounsfield ? "bg-accent" : ""}
                >
                  Hounsfield
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>Show Hounsfield units (HU) for density measurements</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowRuler(!showRuler)}
                  className={showRuler ? "bg-accent" : ""}
                >
                  Ruler
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>Show measurement ruler</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setViewMode(viewMode === "single" ? "grid" : "single")}
                >
                  {viewMode === "single" ? "Grid View" : "Single View"}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>Toggle between single view and grid view of slices</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
    </div>
  )
}