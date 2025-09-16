"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

interface BasicDicomViewerProps {
  selectedFile?: string;
  onClose?: () => void;
}

export function BasicDicomViewer({ selectedFile, onClose }: BasicDicomViewerProps) {
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const elementRef = useRef<HTMLDivElement>(null);

  const addLog = (message: string) => {
    console.log(message);
    setLogs(prev => [...prev, message]);
  };

  useEffect(() => {
    let cornerstone: any = null;
    
    async function initCornerstone() {
      try {
        setLoading(true);
        addLog("Initializing Cornerstone.js...");
        
        // 1. Import Cornerstone Core only
        try {
          const cs = await import('cornerstone-core');
          cornerstone = cs.default || cs;
          addLog("✅ Cornerstone Core imported successfully");
        } catch (error: any) {
          addLog(`❌ Failed to import cornerstone-core: ${error.message}`);
          setError("Failed to load Cornerstone Core library");
          setLoading(false);
          return;
        }
        
        // 2. Check if element is available
        if (!elementRef.current) {
          addLog("❌ DOM element not found");
          setError("DOM element not found");
          setLoading(false);
          return;
        }
        
        // 3. Enable the element
        try {
          cornerstone.enable(elementRef.current);
          addLog("✅ Element enabled successfully");
        } catch (error: any) {
          addLog(`❌ Failed to enable element: ${error.message}`);
          setError(`Failed to enable Cornerstone element: ${error.message}`);
          setLoading(false);
          return;
        }
        
        // 4. Create a dummy image
        const width = 256;
        const height = 256;
        const numPixels = width * height;
        const pixelData = new Uint8Array(numPixels);
        
        // Fill with a simple pattern
        for (let i = 0; i < numPixels; i++) {
          pixelData[i] = i % 256;
        }
        
        // Create a cornerstone Image object
        const image = {
          imageId: 'test-image',
          minPixelValue: 0,
          maxPixelValue: 255,
          slope: 1.0,
          intercept: 0,
          windowCenter: 127,
          windowWidth: 256,
          getPixelData: () => pixelData,
          rows: height,
          columns: width,
          height: height,
          width: width,
          color: false,
          sizeInBytes: numPixels
        };
        
        // 5. Display the image
        try {
          // Register a custom loader for our test image
          cornerstone.registerImageLoader('test-image', () => {
            return Promise.resolve(image);
          });
          
          const loadedImage = await cornerstone.loadImage('test-image');
          cornerstone.displayImage(elementRef.current, loadedImage);
          addLog("✅ Test image displayed successfully");
          
          setLoading(false);
          addLog("Cornerstone basic test completed successfully");
        } catch (error: any) {
          addLog(`❌ Failed to display image: ${error.message}`);
          setError(`Failed to display test image: ${error.message}`);
          setLoading(false);
        }
        
      } catch (error: any) {
        addLog(`❌ Unexpected error: ${error.message}`);
        setError(`An unexpected error occurred: ${error.message}`);
        setLoading(false);
      }
    }
    
    initCornerstone();
    
    // Cleanup
    return () => {
      if (cornerstone && elementRef.current) {
        try {
          cornerstone.disable(elementRef.current);
        } catch (error) {
          console.error("Error disabling Cornerstone element:", error);
        }
      }
    };
  }, []);
  
  return (
    <div className="flex flex-col h-full">
      <div className="bg-background border-b flex items-center justify-between p-3 gap-4">
        <div className="flex items-center gap-3">
          <span className="font-medium text-sm">
            Basic Cornerstone Test
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>
      
      <div className="flex-1 relative bg-black">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
            <div className="text-white">Loading Cornerstone...</div>
          </div>
        )}
        
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
            <div className="bg-card p-4 rounded-lg max-w-md">
              <h3 className="font-semibold text-destructive">Error</h3>
              <p>{error}</p>
              <div className="mt-4 text-xs text-muted-foreground max-h-60 overflow-y-auto p-2 bg-muted/30 rounded">
                <strong>Debug Logs:</strong>
                <pre>
                  {logs.map((log, i) => (
                    <div key={i}>{log}</div>
                  ))}
                </pre>
              </div>
            </div>
          </div>
        )}
        
        <div ref={elementRef} className="cornerstone-element h-full w-full" />
      </div>
      
      <div className="bg-background border-t p-3">
        <div className="text-xs text-muted-foreground">
          {loading ? "Testing Cornerstone compatibility..." : 
           error ? "Cornerstone test failed. See error details above." : 
           "Cornerstone test passed! Cornerstone.js is working properly in this environment."}
        </div>
      </div>
    </div>
  );
}