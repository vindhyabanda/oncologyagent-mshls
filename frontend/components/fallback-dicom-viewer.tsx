"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { ZoomIn, ZoomOut, RotateCw, RotateCcw, Maximize2, Minus, Plus, ChevronLeft, ChevronRight } from "lucide-react"

interface FallbackDicomViewerProps {
  selectedFile?: string
  onClose?: () => void
}

export function FallbackDicomViewer({ selectedFile, onClose }: FallbackDicomViewerProps) {
  const [zoom, setZoom] = useState(100)
  const [rotation, setRotation] = useState(0)
  const [currentSlice, setCurrentSlice] = useState(50)
  const [totalSlices] = useState(120)
  const [brightness, setBrightness] = useState(0)
  const [contrast, setContrast] = useState(0)

  // Mouse interaction state
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  
  // Standard viewer controls
  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 10, 300))
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 10, 30))
  
  const handleRotateClockwise = () => setRotation((prev) => (prev + 90) % 360)
  const handleRotateCounterClockwise = () => setRotation((prev) => (prev - 90 + 360) % 360)
  
  const handleReset = () => {
    setZoom(100)
    setRotation(0)
    setBrightness(0)
    setContrast(0)
  }
  
  // Implement scroll wheel handling for slice navigation
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      
      // Determine scroll direction (positive deltaY is scroll down)
      const scrollDown = e.deltaY > 0
      
      // When scrolling down, move from superior to inferior (increase slice)
      // When scrolling up, move from inferior to superior (decrease slice)
      if (scrollDown && currentSlice < totalSlices) {
        setCurrentSlice(prev => Math.min(prev + 1, totalSlices))
      } else if (!scrollDown && currentSlice > 1) {
        setCurrentSlice(prev => Math.max(prev - 1, 1))
      }
    }
    
    const viewerElement = document.getElementById('fallback-viewer')
    if (viewerElement) {
      viewerElement.addEventListener('wheel', handleWheel, { passive: false })
      return () => {
        viewerElement.removeEventListener('wheel', handleWheel)
      }
    }
  }, [currentSlice, totalSlices])
  
  // Handle mouse events for contrast adjustment
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX, y: e.clientY })
  }
  
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    
    const deltaX = e.clientX - dragStart.x
    const deltaY = e.clientY - dragStart.y
    
    // Left click + drag for contrast/brightness
    if (e.buttons === 1) {
      // Horizontal movement adjusts contrast
      setContrast(prev => {
        const newValue = Math.max(-50, Math.min(50, prev + deltaX * 0.5))
        return newValue
      })
      
      // Vertical movement adjusts brightness
      setBrightness(prev => {
        const newValue = Math.max(-50, Math.min(50, prev - deltaY * 0.5))
        return newValue
      })
    }
    
    setDragStart({ x: e.clientX, y: e.clientY })
  }
  
  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleSliceChange = (values: number[]) => {
    setCurrentSlice(values[0])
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

  // Function to handle brightness and contrast changes
  const handleBrightnessChange = (values: number[]) => {
    setBrightness(values[0])
  }
  
  const handleContrastChange = (values: number[]) => {
    setContrast(values[0])
  }
  
  return (
    <div className="flex flex-col h-full select-none">
      {/* Top toolbar */}
      <div className="bg-background border-b flex items-center justify-between p-3 gap-4">
        <div className="flex items-center gap-3">
          <span className="font-medium text-sm">
            {selectedFile ? selectedFile.split('/').pop() : 'DICOM Viewer (Fallback)'}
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
              value={currentSlice}
              onChange={(e) => setCurrentSlice(parseInt(e.target.value))}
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
      <div className="flex-1 relative bg-black overflow-hidden flex items-center justify-center">
        <div
          style={{
            transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
            transition: "transform 0.1s ease",
            filter: `brightness(${100 + brightness}%) contrast(${100 + contrast}%)`,
          }}
        >
          <img
            src="/ct-chest-scan-axial-view.jpg"
            alt="DICOM Scan"
            className="max-h-[90vh] max-w-[90vw] object-contain"
          />
        </div>
        
        {/* HUD overlay */}
        <div className="absolute bottom-4 left-4 text-white text-xs bg-black/50 px-3 py-2 rounded-md">
          <div>Window: L:40 W:400</div>
          <div className="mt-1">Slice: {currentSlice}/{totalSlices}</div>
        </div>
        
        {/* Warning message */}
        <div className="absolute top-4 right-4 bg-black/70 text-amber-400 text-xs px-3 py-2 rounded">
          Fallback Mode: Cornerstone.js could not be initialized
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
                value={brightness}
                onChange={(e) => setBrightness(parseInt(e.target.value))}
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
                value={contrast}
                onChange={(e) => setContrast(parseInt(e.target.value))}
                min={-50}
                max={50}
                step={1}
                className="w-[100px]"
              />
              <Plus className="h-3 w-3" />
            </div>
          </div>
        </div>
        
        <div className="text-xs text-muted-foreground">
          Note: This is a fallback viewer. Some advanced features are unavailable.
        </div>
      </div>
    </div>
  )
}