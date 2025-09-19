'use client';

import React, { useRef, useEffect, useState } from 'react';
import { niftiFileService, NiftiFile } from '../lib/nifti-file-service';
import { Card, CardContent } from './ui/card';
import dynamic from 'next/dynamic';

const NiivueViewer = dynamic(() => import('./niivue-viewer'), { ssr: false });

interface EnhancedMedicalViewerProps {
  patientId: string;
  seriesId?: string;
  onError?: (error: string) => void;
}

export default function EnhancedMedicalViewer({ 
  patientId, 
  seriesId, 
  onError 
}: EnhancedMedicalViewerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [niftiFile, setNiftiFile] = useState<NiftiFile | null>(null);

  // Load NIfTI file when seriesId is provided
  useEffect(() => {
    const loadNiftiFile = async () => {
      if (!seriesId) return;
      
      try {
        setIsLoading(true);
        setError(null);
        
        console.log(`EnhancedMedicalViewer: Loading NIfTI file for patient ${patientId}, series ${seriesId}`);
        const file = await niftiFileService.getFilesBySeries(patientId, seriesId);
        
        if (file) {
          console.log(`EnhancedMedicalViewer: Loaded NIfTI file:`, file);
          setNiftiFile(file);
        } else {
          const errorMsg = `No NIfTI file found for series ${seriesId}`;
          console.error(`EnhancedMedicalViewer: ${errorMsg}`);
          setError(errorMsg);
          onError?.(errorMsg);
        }
      } catch (err) {
        const errorMsg = `Failed to load NIfTI file: ${err}`;
        console.error('EnhancedMedicalViewer:', errorMsg);
        setError(errorMsg);
        onError?.(errorMsg);
      } finally {
        setIsLoading(false);
      }
    };

    loadNiftiFile();
  }, [patientId, seriesId, onError]);

  if (!seriesId) {
    return (
      <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
        Select a series to view
      </div>
    );
  }

  return (
    <div className="w-full h-full relative">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm z-10">
          Loading volume...
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-900 text-white text-sm z-10">
          {error}
        </div>
      )}
      {niftiFile && !isLoading && !error && (
        <NiivueViewer
          url={niftiFile.path}
          overlayUrl={niftiFile.hasOverlay ? niftiFile.path + '/overlay' : undefined}
          height={460}
        />
      )}
    </div>
  );
}