"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { dicomFileService, DicomFile } from "@/lib/dicom-file-service"
import { ZoomIn, ZoomOut, RotateCw, RotateCcw, Maximize2, X, ChevronLeft, ChevronRight } from "lucide-react"

interface LocalDicomViewerProps {
  patientId?: string
  selectedFile?: string
  onClose?: () => void
}

export function LocalDicomViewer({ patientId = "PAT40121", selectedFile, onClose }: LocalDicomViewerProps) {
  const [files, setFiles] = useState<DicomFile[]>([])
  const [currentFileIndex, setCurrentFileIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [logs, setLogs] = useState<string[]>([])
  const [cornerstoneInitialized, setCornerstoneInitialized] = useState(false)
  const elementRef = useRef<HTMLDivElement>(null)
  const cornerstoneRef = useRef<any>(null)

  const addLog = (message: string) => {
    console.log(`[DICOM Viewer] ${message}`)
    setLogs(prev => [...prev.slice(-20), `${new Date().toLocaleTimeString()}: ${message}`])
  }

  // Load DICOM files for the patient
  useEffect(() => {
    const loadFiles = async () => {
      try {
        addLog(`Loading DICOM files for patient ${patientId}`)
        const patientFiles = await dicomFileService.getFilesByPatient(patientId)
        setFiles(patientFiles)
        addLog(`Found ${patientFiles.length} DICOM files`)
        
        if (selectedFile) {
          const fileIndex = patientFiles.findIndex(f => f.path === selectedFile || f.name === selectedFile)
          if (fileIndex >= 0) {
            setCurrentFileIndex(fileIndex)
            addLog(`Selected file: ${patientFiles[fileIndex].name}`)
          }
        }
      } catch (err: any) {
        addLog(`Error loading files: ${err.message}`)
        setError(`Failed to load DICOM files: ${err.message}`)
      }
    }

    loadFiles()
  }, [patientId, selectedFile])

  // Initialize Cornerstone
  useEffect(() => {
    let mounted = true

    const initializeCornerstone = async () => {
      if (!elementRef.current) {
        addLog("DOM element not ready")
        return
      }

      try {
        setLoading(true)
        addLog("Initializing Cornerstone.js...")

        // Import cornerstone-core
        const cornerstoneModule = await import('cornerstone-core')
        const cornerstone = cornerstoneModule.default || cornerstoneModule
        cornerstoneRef.current = cornerstone

        if (!cornerstone) {
          throw new Error("Failed to load cornerstone-core")
        }
        addLog("✅ Cornerstone core loaded")

        // Import cornerstone-wado-image-loader
        const wadoModule = await import('cornerstone-wado-image-loader')
        const cornerstoneWADOImageLoader = wadoModule.default || wadoModule
        
        if (!cornerstoneWADOImageLoader) {
          throw new Error("Failed to load cornerstone-wado-image-loader")
        }
        addLog("✅ WADO Image Loader loaded")

        // Import dicom-parser
        const dicomParserModule = await import('dicom-parser')
        const dicomParser = dicomParserModule.default || dicomParserModule
        
        if (!dicomParser) {
          throw new Error("Failed to load dicom-parser")
        }
        addLog("✅ DICOM Parser loaded")

        // Configure the WADO Image Loader
        cornerstoneWADOImageLoader.external.cornerstone = cornerstone
        cornerstoneWADOImageLoader.external.dicomParser = dicomParser

        // Configure WADO Image Loader for local files
        cornerstoneWADOImageLoader.configure({
          useWebWorkers: false, // Disable web workers for local files
          decodeConfig: {
            convertFloatPixelDataToInt: false,
            use16BitDataType: false
          }
        })

        addLog("✅ WADO Image Loader configured")

        // Enable the element for Cornerstone
        if (!mounted) return
        
        cornerstone.enable(elementRef.current)
        addLog("✅ Cornerstone element enabled")

        setCornerstoneInitialized(true)
        setLoading(false)
        addLog("Cornerstone initialization complete")

      } catch (err: any) {
        addLog(`❌ Initialization error: ${err.message}`)
        setError(`Failed to initialize Cornerstone: ${err.message}`)
        setLoading(false)
      }
    }

    initializeCornerstone()

    return () => {
      mounted = false
      if (cornerstoneRef.current && elementRef.current) {
        try {
          cornerstoneRef.current.disable(elementRef.current)
          addLog("Cornerstone element disabled")
        } catch (err) {
          console.error("Error disabling Cornerstone:", err)
        }
      }
    }
  }, [])

  // Load image when cornerstone is ready and file is selected
  useEffect(() => {
    if (!cornerstoneInitialized || !cornerstoneRef.current || !elementRef.current || files.length === 0) {
      return
    }

    const currentFile = files[currentFileIndex]
    if (!currentFile) return

    const loadImage = async () => {
      try {
        addLog(`Loading image: ${currentFile.name}`)
        
        // Create the image ID - we need to handle local files properly
        const imageId = `wadouri:${currentFile.path}`
        addLog(`Image ID: ${imageId}`)
        
        // First, let's test if the URL is accessible
        try {
          addLog(`Testing URL accessibility...`)
          const testResponse = await fetch(currentFile.path)
          addLog(`URL test - Status: ${testResponse.status}, Content-Type: ${testResponse.headers.get('content-type')}`)
          if (!testResponse.ok) {
            addLog(`❌ URL not accessible: ${testResponse.status} ${testResponse.statusText}`)
            throw new Error(`Cannot access DICOM file: ${testResponse.status} ${testResponse.statusText}`)
          }
          addLog(`✅ URL is accessible`)
        } catch (urlError: any) {
          addLog(`❌ URL test failed: ${urlError.message}`)
          throw new Error(`URL test failed: ${urlError.message}`)
        }
        
        // Load and display the image
        addLog(`Attempting to load image with Cornerstone...`)
        const image = await cornerstoneRef.current.loadImage(imageId)
        addLog("✅ Image loaded successfully")
        
        cornerstoneRef.current.displayImage(elementRef.current, image)
        addLog("✅ Image displayed")
        
        // Reset viewport
        cornerstoneRef.current.reset(elementRef.current)
        
        setError(null)
      } catch (err: any) {
        const errorMessage = err.message || err.toString() || 'Unknown error'
        addLog(`❌ Image loading error: ${errorMessage}`)
        console.error('Full error object:', err)
        setError(`Failed to load image: ${errorMessage}`)
      }
    }

    loadImage()
  }, [cornerstoneInitialized, currentFileIndex, files])

  const handlePreviousImage = () => {
    if (currentFileIndex > 0) {
      setCurrentFileIndex(currentFileIndex - 1)
    }
  }

  const handleNextImage = () => {
    if (currentFileIndex < files.length - 1) {
      setCurrentFileIndex(currentFileIndex + 1)
    }
  }

  const handleZoomIn = () => {
    if (cornerstoneRef.current && elementRef.current) {
      const viewport = cornerstoneRef.current.getViewport(elementRef.current)
      viewport.scale += 0.25
      cornerstoneRef.current.setViewport(elementRef.current, viewport)
    }
  }

  const handleZoomOut = () => {
    if (cornerstoneRef.current && elementRef.current) {
      const viewport = cornerstoneRef.current.getViewport(elementRef.current)
      viewport.scale = Math.max(0.1, viewport.scale - 0.25)
      cornerstoneRef.current.setViewport(elementRef.current, viewport)
    }
  }

  const handleRotate = () => {
    if (cornerstoneRef.current && elementRef.current) {
      const viewport = cornerstoneRef.current.getViewport(elementRef.current)
      viewport.rotation += 90
      cornerstoneRef.current.setViewport(elementRef.current, viewport)
    }
  }

  const handleReset = () => {
    if (cornerstoneRef.current && elementRef.current) {
      cornerstoneRef.current.reset(elementRef.current)
    }
  }

  const currentFile = files[currentFileIndex]

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-background border-b flex items-center justify-between p-3">
        <div className="flex items-center gap-3">
          <span className="font-medium text-sm">
            {currentFile ? currentFile.name : 'DICOM Viewer'}
          </span>
          <span className="text-xs text-muted-foreground">
            {files.length > 0 ? `${currentFileIndex + 1} of ${files.length}` : 'No files'}
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handlePreviousImage} disabled={currentFileIndex <= 0}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleNextImage} disabled={currentFileIndex >= files.length - 1}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          
          <div className="w-px h-6 bg-border mx-2" />
          
          <Button variant="ghost" size="sm" onClick={handleZoomOut}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleZoomIn}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleRotate}>
            <RotateCw className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <Maximize2 className="h-4 w-4" />
          </Button>
          
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Viewer Area */}
      <div className="flex-1 relative bg-black">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
            <div className="text-white">Initializing DICOM viewer...</div>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
            <Card className="max-w-md">
              <CardHeader>
                <CardTitle className="text-destructive">DICOM Viewer Error</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-4">{error}</p>
                <details className="text-xs">
                  <summary className="cursor-pointer mb-2">Debug Logs</summary>
                  <div className="bg-muted/30 p-2 rounded max-h-40 overflow-y-auto">
                    {logs.map((log, i) => (
                      <div key={i} className="font-mono text-xs">{log}</div>
                    ))}
                  </div>
                </details>
              </CardContent>
            </Card>
          </div>
        )}

        <div ref={elementRef} className="cornerstone-element w-full h-full" />
      </div>

      {/* Footer */}
      <div className="bg-background border-t p-2">
        <div className="text-xs text-muted-foreground">
          Patient: {patientId} | 
          {currentFile && ` Modality: ${currentFile.modality} | Size: ${currentFile.size}`}
        </div>
      </div>
    </div>
  )
}