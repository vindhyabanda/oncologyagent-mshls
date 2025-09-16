"use client"

// This file is used to detect if the website is being viewed in an environment 
// that properly supports Cornerstone.js
import { useEffect, useState } from "react"

type CornerStoneStatus = {
  supported: boolean;
  reason: string | null;
}

export function useCornerStoneCompatibility(): CornerStoneStatus {
  const [status, setStatus] = useState<CornerStoneStatus>({ 
    supported: false, 
    reason: "Compatibility check not completed" 
  });

  useEffect(() => {
    const checkCornerStoneCompatibility = async () => {
      try {
        // Check if we're in a browser environment
        if (typeof window === 'undefined') {
          setStatus({ 
            supported: false, 
            reason: "Not in browser environment" 
          });
          return;
        }

        // Check if canvas is supported
        const canvas = document.createElement('canvas');
        if (!canvas || !canvas.getContext) {
          setStatus({ 
            supported: false, 
            reason: "Canvas not supported in this browser" 
          });
          return;
        }

        // Check for WebGL support
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (!gl) {
          setStatus({ 
            supported: false, 
            reason: "WebGL not supported in this browser" 
          });
          return;
        }

        // Try to import Cornerstone
        try {
          const cornerstoneModule = await import('cornerstone-core');
          const cornerstone = cornerstoneModule.default || cornerstoneModule;
          
          if (!cornerstone) {
            setStatus({ 
              supported: false, 
              reason: "Failed to load Cornerstone Core" 
            });
            return;
          }

          // Try to import cornerstone tools
          try {
            const cornerstoneToolsModule = await import('cornerstone-tools');
            const cornerstoneTools = cornerstoneToolsModule.default || cornerstoneToolsModule;
            
            if (!cornerstoneTools) {
              setStatus({ 
                supported: false, 
                reason: "Failed to load Cornerstone Tools" 
              });
              return;
            }
            
            // Check for critical cornerstoneTools properties/methods
            if (typeof cornerstoneTools.init !== 'function') {
              setStatus({
                supported: false,
                reason: "Cornerstone Tools missing required methods"
              });
              return;
            }
          } catch (error: any) {
            setStatus({ 
              supported: false, 
              reason: `Error loading Cornerstone Tools: ${error.message}` 
            });
            return;
          }

          // All checks passed
          setStatus({ 
            supported: true, 
            reason: null 
          });
        } catch (error: any) {
          setStatus({ 
            supported: false, 
            reason: `Error loading Cornerstone libraries: ${error.message}` 
          });
        }
      } catch (e: any) {
        setStatus({ 
          supported: false, 
          reason: `Unexpected error during compatibility check: ${e.message}` 
        });
      }
    };

    checkCornerStoneCompatibility();
  }, []);

  return status;
}