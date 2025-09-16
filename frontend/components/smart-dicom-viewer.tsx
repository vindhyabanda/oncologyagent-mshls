"use client"

import { useState, useEffect } from "react"
import { CornerstoneDicomViewer } from "@/components/cornerstone-dicom-viewer"
import { FallbackDicomViewer } from "@/components/fallback-dicom-viewer"
import { useCornerStoneCompatibility } from "@/lib/use-cornerstone-compatibility"

interface SmartDicomViewerProps {
  selectedFile?: string
  dicomFilesPath?: string
  onClose?: () => void
}

export function SmartDicomViewer({ 
  selectedFile, 
  dicomFilesPath,
  onClose 
}: SmartDicomViewerProps) {
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { supported, reason } = useCornerStoneCompatibility();
  
  // If an error occurs in the CornerstoneDicomViewer, this function will be called
  const handleError = (error: Error) => {
    console.error("Error in CornerstoneDicomViewer:", error);
    setHasError(true);
    setErrorMessage(error.message);
  };
  
  // Reset error state if selectedFile changes
  useEffect(() => {
    setHasError(false);
    setErrorMessage(null);
  }, [selectedFile]);
  
  // If Cornerstone is not supported or there was an error, use the fallback viewer
  if (!supported || hasError) {
    return (
      <div className="relative">
        {(reason || errorMessage) && (
          <div className="absolute top-0 right-0 m-2 p-2 bg-black/70 text-amber-400 text-xs rounded z-10">
            Fallback Mode: {reason || errorMessage || "Cornerstone.js could not be initialized"}
          </div>
        )}
        <FallbackDicomViewer 
          selectedFile={selectedFile}
          onClose={onClose}
        />
      </div>
    );
  }
  
  // Cornerstone is supported, try to use it
  return (
    <div className="relative">
      <CornerstoneDicomViewer 
        selectedFile={selectedFile}
        dicomFilesPath={dicomFilesPath}
        onClose={onClose}
      />
    </div>
  );
}