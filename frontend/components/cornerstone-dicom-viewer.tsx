"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { ZoomIn, ZoomOut, RotateCw, RotateCcw, Maximize2, Minus, Plus, ChevronLeft, ChevronRight, Info } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { createCornerStonePolyfill } from "@/lib/cornerstone-polyfill"

// We'll dynamically import these libraries
// This avoids SSR issues with Next.js and browser-only libraries
let cornerstone: any = null;
let cornerstoneTools: any = null;
let cornerstoneWADOImageLoader: any = null;
let dicomParser: any = null;

interface CornerstoneDicomViewerProps {
  selectedFile?: string
  dicomFilesPath?: string
  onClose?: () => void
}

export function CornerstoneDicomViewer({ 
  selectedFile, 
  dicomFilesPath = '/DICOM files/PAT40121',
  onClose 
}: CornerstoneDicomViewerProps) {
  const [zoom, setZoom] = useState(100)
  const [rotation, setRotation] = useState(0)
  const [currentSliceIndex, setCurrentSliceIndex] = useState(0)
  const [totalSlices, setTotalSlices] = useState(0)
  const [windowLevel, setWindowLevel] = useState(40)
  const [windowWidth, setWindowWidth] = useState(400)
  const [brightness, setBrightness] = useState(0)
  const [contrast, setContrast] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [availableFiles, setAvailableFiles] = useState<string[]>([])
  const [currentFilePath, setCurrentFilePath] = useState<string | null>(null)

  // Define refs
  const elementRef = useRef<HTMLDivElement>(null)
  const loadedImages = useRef<string[]>([])

  // Initialize Cornerstone and tools
  useEffect(() => {
    // This is where we would normally initialize Cornerstone
    const initCornerstone = async () => {
      try {
        setIsLoading(true);
        console.log("Initializing Cornerstone.js...");
        
        // Dynamically import the libraries to avoid SSR issues
        if (!cornerstone) {
          console.log("Loading cornerstone libraries...");
          
          try {
            const cornerstoneModule = await import('cornerstone-core');
            cornerstone = cornerstoneModule.default || cornerstoneModule;
            console.log("Cornerstone Core loaded successfully:", !!cornerstone);
            
            const cornerstoneToolsModule = await import('cornerstone-tools');
            cornerstoneTools = cornerstoneToolsModule.default || cornerstoneToolsModule;
            console.log("Cornerstone Tools loaded successfully:", !!cornerstoneTools);
            
            const cornerstoneWADOImageLoaderModule = await import('cornerstone-wado-image-loader');
            cornerstoneWADOImageLoader = cornerstoneWADOImageLoaderModule.default || cornerstoneWADOImageLoaderModule;
            console.log("Cornerstone WADO Image Loader loaded successfully:", !!cornerstoneWADOImageLoader);
            
            const dicomParserModule = await import('dicom-parser');
            dicomParser = dicomParserModule.default || dicomParserModule;
            console.log("DICOM Parser loaded successfully:", !!dicomParser);
            
            // If any of the cornerstone libraries failed to load, use polyfill
            if (!cornerstone || !cornerstoneTools || !cornerstoneTools.EVENTS || 
                !cornerstoneWADOImageLoader || !dicomParser) {
              console.warn("One or more Cornerstone libraries failed to load properly, using polyfill");
              const polyfill = createCornerStonePolyfill();
              
              if (!cornerstone) cornerstone = polyfill.cornerstone;
              if (!cornerstoneTools || !cornerstoneTools.EVENTS) cornerstoneTools = polyfill.cornerstoneTools;
              if (!cornerstoneWADOImageLoader) cornerstoneWADOImageLoader = polyfill.cornerstoneWADOImageLoader;
              if (!dicomParser) dicomParser = polyfill.dicomParser;
              
              // If we're using the polyfill, throw an error to use the fallback viewer
              throw new Error("Using Cornerstone polyfill - fallback to basic viewer");
            }
          } catch (importError: any) {
            console.error("Error importing Cornerstone libraries:", importError);
            throw new Error(`Failed to import Cornerstone libraries: ${importError.message}`);
          }
        }
        
        // Register the dicomParser for use with cornerstoneWADOImageLoader
        if (cornerstoneWADOImageLoader && dicomParser) {
          try {
            console.log("Registering dicomParser with cornerstoneWADOImageLoader");
            cornerstoneWADOImageLoader.external.dicomParser = dicomParser;
            
            // Set up decoder for WADO Image Loader
            if (cornerstoneWADOImageLoader.webWorkerManager) {
              console.log("Initializing WADO Image Loader web workers");
              cornerstoneWADOImageLoader.webWorkerManager.initialize({
                maxWebWorkers: navigator.hardwareConcurrency || 1,
                startWebWorkersOnDemand: true,
              });
            }
          } catch (configError) {
            console.error("Error configuring WADO Image Loader:", configError);
          }
        }
        
        // Register the Cornerstone tools we'll need
        if (cornerstoneTools) {
          try {
            console.log("Initializing Cornerstone Tools");
            // Check if cornerstoneTools has the necessary methods and properties
            if (typeof cornerstoneTools.init === 'function') {
              cornerstoneTools.init({
                globalToolSyncEnabled: true,
                showSVGCursors: true,
              });
              
              // Check if the tool classes exist before trying to add them
              if (cornerstoneTools.WwwcTool) cornerstoneTools.addTool(cornerstoneTools.WwwcTool);
              if (cornerstoneTools.ZoomTool) cornerstoneTools.addTool(cornerstoneTools.ZoomTool);
              if (cornerstoneTools.PanTool) cornerstoneTools.addTool(cornerstoneTools.PanTool);
              if (cornerstoneTools.StackScrollTool) cornerstoneTools.addTool(cornerstoneTools.StackScrollTool);
            } else {
              console.warn("cornerstoneTools.init is not a function - may be using an incompatible version");
            }
          } catch (toolsError) {
            console.error("Error initializing Cornerstone Tools:", toolsError);
          }
        }

        // Enable element
        if (elementRef.current && cornerstone) {
          try {
            console.log("Enabling Cornerstone element");
            cornerstone.enable(elementRef.current);
            
            // Set active tools if cornerstoneTools is available
            if (cornerstoneTools && typeof cornerstoneTools.setToolActive === 'function') {
              try {
                console.log("Setting active tools");
                // Only set active tools if the method exists
                cornerstoneTools.setToolActive('Wwwc', { mouseButtonMask: 1 });
                cornerstoneTools.setToolActive('Zoom', { mouseButtonMask: 2 });
                cornerstoneTools.setToolActive('Pan', { mouseButtonMask: 4 });
                cornerstoneTools.setToolActive('StackScroll', { mouseButtonMask: 0 });
              } catch (toolError) {
                console.error("Error setting active tools:", toolError);
                // Continue anyway - this is not critical
              }
            } else {
              console.warn("cornerstone.setToolActive is not available");
            }
          } catch (enableError: any) {
            console.error('Error enabling Cornerstone element:', enableError);
            setError(`Failed to initialize DICOM viewer element: ${enableError.message || 'Unknown error'}`);
            return; // Exit early to prevent further processing
          }
        } else {
          if (!elementRef.current) {
            console.error('Element reference is null');
            setError('Failed to initialize DICOM viewer: Element reference not found');
            return;
          }
          
          if (!cornerstone) {
            console.error('Cornerstone is not initialized');
            setError('Failed to initialize DICOM viewer: Cornerstone library not available');
            return;
          }
        }
        
        // For demo purposes, let's scan for available DICOM files
        // In a real application, this would be done via an API call to the backend
        console.log("Setting up DICOM file paths with base path:", dicomFilesPath);
        const sampleDicomPaths = [
          // These paths should match the actual DICOM files in your project
          `${dicomFilesPath}/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-101.dcm`,
          `${dicomFilesPath}/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-107.dcm`,
          `${dicomFilesPath}/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-84.dcm`,
          `${dicomFilesPath}/1.2.840.114350.2.662.2.798268.2.39470997.1/MG/71300000/PAT40121-1.2.840.114350.2.662.2.798268.2.39470997.1-MG-71300000-90.dcm`,
        ]
        setAvailableFiles(sampleDicomPaths)
        setTotalSlices(sampleDicomPaths.length)
        
        // If a selectedFile is provided, use it, otherwise use the first available file
        const fileToLoad = selectedFile || sampleDicomPaths[0]
        console.log("Using DICOM file:", fileToLoad);
        setCurrentFilePath(fileToLoad)
        
        loadedImages.current = sampleDicomPaths
        setIsLoading(false)
      } catch (initError: any) {
        console.error('Error initializing Cornerstone:', initError)
        setError(`Failed to initialize DICOM viewer: ${initError.message || 'Unknown error'}`)
        setIsLoading(false)
      }
    }

    initCornerstone()

    // Cleanup function to disable the element when component unmounts
    return () => {
      if (elementRef.current) {
        cornerstone.disable(elementRef.current)
      }
    }
  }, [dicomFilesPath, selectedFile])

  // Load and display a DICOM image when currentFilePath changes
  useEffect(() => {
    const loadAndDisplayImage = async () => {
      if (!elementRef.current || !currentFilePath || !cornerstone) {
        console.log("Cannot load image - missing requirements:", { 
          element: !!elementRef.current,
          filePath: !!currentFilePath,
          cornerstone: !!cornerstone
        });
        return;
      }
      
      try {
        setIsLoading(true);
        console.log("Starting to load DICOM image:", currentFilePath);
        
        // For demo purposes without actual server connection, we'll use a simulated load
        const simulatedImageId = `simulated:${currentFilePath}`;
        console.log("Using simulated image ID:", simulatedImageId);
        
        // Register a custom loader for our simulated images
        if (!cornerstone.imageCache.hasImageId(simulatedImageId)) {
          console.log("Registering custom image loader");
          
          cornerstone.registerUnknownImageLoader((imageId: string) => {
            console.log("Custom loader called for:", imageId);
            
            return new Promise((resolve, reject) => {
              const img = new Image();
              img.src = '/ct-chest-scan-axial-view.jpg'; // Sample image for demonstration
              console.log("Loading sample image from:", img.src);
              
              img.onload = () => {
                console.log("Sample image loaded successfully:", img.width, "x", img.height);
                
                try {
                  const canvas = document.createElement('canvas');
                  canvas.width = img.width;
                  canvas.height = img.height;
                  const ctx = canvas.getContext('2d');
                  
                  if (ctx) {
                    ctx.drawImage(img, 0, 0);
                    
                    // Create a simulated cornerstone image object
                    const imageObject = {
                      imageId,
                      minPixelValue: 0,
                      maxPixelValue: 255,
                      slope: 1.0,
                      intercept: 0,
                      windowCenter: windowLevel,
                      windowWidth: windowWidth,
                      getPixelData: () => {
                        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                        return imageData.data;
                      },
                      rows: img.height,
                      columns: img.width,
                      height: img.height,
                      width: img.width,
                      color: true,
                      rgba: true,
                      columnPixelSpacing: 0.8,
                      rowPixelSpacing: 0.8,
                      sizeInBytes: img.width * img.height * 4
                    };
                    
                    console.log("Created simulated cornerstone image object");
                    resolve(imageObject);
                  } else {
                    const error = new Error("Failed to get 2D context from canvas");
                    console.error(error);
                    reject(error);
                  }
                } catch (canvasError) {
                  console.error("Error creating canvas or image object:", canvasError);
                  reject(canvasError);
                }
              };
              
              img.onerror = (e) => {
                const error = new Error(`Failed to load sample image: ${e}`);
                console.error(error);
                setError('Failed to load DICOM image: Sample image could not be loaded');
                reject(error);
              };
            });
          });
        }
        
        try {
          console.log("Loading image with cornerstone:", simulatedImageId);
          const image = await cornerstone.loadImage(simulatedImageId);
          console.log("Image loaded successfully, displaying...");
          
          cornerstone.displayImage(elementRef.current, image);
          
          // Update window/level and other display settings
          const viewport = cornerstone.getViewport(elementRef.current);
          viewport.voi.windowWidth = windowWidth;
          viewport.voi.windowCenter = windowLevel;
          viewport.scale = zoom / 100;
          viewport.rotation = rotation;
          
          cornerstone.setViewport(elementRef.current, viewport);
          
          console.log("Image displayed successfully");
          setIsLoading(false);
        } catch (loadError) {
          console.error('Error loading or displaying image:', loadError);
          setError('Failed to load or display the DICOM image');
          setIsLoading(false);
          throw loadError;
        }
      } catch (err) {
        console.error('Error in image loading process:', err);
        setError('Failed to process DICOM image');
        setIsLoading(false);
      }
    };
    
    loadAndDisplayImage().catch(error => {
      console.error("Uncaught error in loadAndDisplayImage:", error);
    });
  }, [currentFilePath, windowLevel, windowWidth, zoom, rotation]);

  // Handle slice navigation
  const handlePreviousSlice = () => {
    if (currentSliceIndex > 0) {
      const newIndex = currentSliceIndex - 1;
      setCurrentSliceIndex(newIndex);
      setCurrentFilePath(loadedImages.current[newIndex]);
    }
  };

  const handleNextSlice = () => {
    if (currentSliceIndex < totalSlices - 1) {
      const newIndex = currentSliceIndex + 1;
      setCurrentSliceIndex(newIndex);
      setCurrentFilePath(loadedImages.current[newIndex]);
    }
  };

  const handleSliceChange = (values: number[]) => {
    const newIndex = values[0];
    setCurrentSliceIndex(newIndex);
    setCurrentFilePath(loadedImages.current[newIndex]);
  };
  
  // Handle scroll for slice navigation (superior to inferior in axial plane)
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (!elementRef.current) return;
      
      e.preventDefault();
      
      // Determine scroll direction (positive deltaY is scroll down)
      const scrollDown = e.deltaY > 0;
      
      // When scrolling down, move from superior to inferior (increase slice index)
      // When scrolling up, move from inferior to superior (decrease slice index)
      if (scrollDown) {
        handleNextSlice();
      } else {
        handlePreviousSlice();
      }
    };
    
    const element = elementRef.current;
    if (element) {
      element.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        element.removeEventListener('wheel', handleWheel);
      };
    }
  }, [currentSliceIndex, totalSlices]);
  
  // Handle mouse events for contrast adjustment and panning
  const [isDragging, setIsDragging] = useState(false);
  const [lastPosition, setLastPosition] = useState({ x: 0, y: 0 });
  
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setLastPosition({ x: e.clientX, y: e.clientY });
  };
  
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !elementRef.current) return;
    
    const deltaX = e.clientX - lastPosition.x;
    const deltaY = e.clientY - lastPosition.y;
    
    // On left click + drag, adjust contrast (window width/level)
    // Horizontal movement changes window width (contrast)
    // Vertical movement changes window level (brightness)
    if (e.buttons === 1) {
      // Adjust the sensitivity of the window width/level adjustment
      const windowWidthAdjustment = deltaX * 5;
      const windowLevelAdjustment = -deltaY * 2; // Negative so dragging up increases brightness
      
      setWindowWidth(prevWidth => {
        const newWidth = Math.max(1, prevWidth + windowWidthAdjustment);
        if (elementRef.current) {
          try {
            const viewport = cornerstone.getViewport(elementRef.current);
            viewport.voi.windowWidth = newWidth;
            cornerstone.setViewport(elementRef.current, viewport);
          } catch (err) {
            console.error('Error adjusting window width:', err);
          }
        }
        return newWidth;
      });
      
      setWindowLevel(prevLevel => {
        const newLevel = prevLevel + windowLevelAdjustment;
        if (elementRef.current) {
          try {
            const viewport = cornerstone.getViewport(elementRef.current);
            viewport.voi.windowCenter = newLevel;
            cornerstone.setViewport(elementRef.current, viewport);
          } catch (err) {
            console.error('Error adjusting window level:', err);
          }
        }
        return newLevel;
      });
    }
    
    setLastPosition({ x: e.clientX, y: e.clientY });
  };
  
  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Handle zoom, rotation and reset
  const handleZoomIn = () => {
    setZoom((prev) => {
      const newZoom = Math.min(prev + 10, 300)
      if (elementRef.current) {
        const viewport = cornerstone.getViewport(elementRef.current)
        viewport.scale = newZoom / 100
        cornerstone.setViewport(elementRef.current, viewport)
      }
      return newZoom
    })
  }

  const handleZoomOut = () => {
    setZoom((prev) => {
      const newZoom = Math.max(prev - 10, 30)
      if (elementRef.current) {
        const viewport = cornerstone.getViewport(elementRef.current)
        viewport.scale = newZoom / 100
        cornerstone.setViewport(elementRef.current, viewport)
      }
      return newZoom
    })
  }
  
  const handleRotateClockwise = () => {
    setRotation((prev) => {
      const newRotation = (prev + 90) % 360
      if (elementRef.current) {
        const viewport = cornerstone.getViewport(elementRef.current)
        viewport.rotation = newRotation
        cornerstone.setViewport(elementRef.current, viewport)
      }
      return newRotation
    })
  }
  
  const handleRotateCounterClockwise = () => {
    setRotation((prev) => {
      const newRotation = (prev - 90 + 360) % 360
      if (elementRef.current) {
        const viewport = cornerstone.getViewport(elementRef.current)
        viewport.rotation = newRotation
        cornerstone.setViewport(elementRef.current, viewport)
      }
      return newRotation
    })
  }
  
  const handleReset = () => {
    setZoom(100)
    setRotation(0)
    setBrightness(0)
    setContrast(0)
    setWindowLevel(40)
    setWindowWidth(400)
    
    if (elementRef.current) {
      const viewport = cornerstone.getDefaultViewportForImage(elementRef.current, cornerstone.getImage(elementRef.current))
      viewport.voi.windowWidth = 400
      viewport.voi.windowCenter = 40
      cornerstone.setViewport(elementRef.current, viewport)
      cornerstone.updateImage(elementRef.current)
    }
  }
  
  // Handle window/level changes
  const handleBrightnessChange = (values: number[]) => {
    const newBrightness = values[0]
    setBrightness(newBrightness)
    
    // In Cornerstone, brightness is usually controlled by window center (level)
    setWindowLevel(prev => {
      const newLevel = 40 + newBrightness
      if (elementRef.current) {
        const viewport = cornerstone.getViewport(elementRef.current)
        viewport.voi.windowCenter = newLevel
        cornerstone.setViewport(elementRef.current, viewport)
      }
      return newLevel
    })
  }
  
  const handleContrastChange = (values: number[]) => {
    const newContrast = values[0]
    setContrast(newContrast)
    
    // In Cornerstone, contrast is usually controlled by window width
    setWindowWidth(prev => {
      const newWidth = 400 + newContrast * 10
      if (elementRef.current) {
        const viewport = cornerstone.getViewport(elementRef.current)
        viewport.voi.windowWidth = newWidth
        cornerstone.setViewport(elementRef.current, viewport)
      }
      return newWidth
    })
  }

  // Handle keyboard shortcuts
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
      case "Escape":
        onClose?.()
        break
      default:
        break
    }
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
            {currentFilePath ? currentFilePath.split('/').pop() : 'DICOM Viewer'}
          </span>
          <span className="text-xs text-muted-foreground">
            Slice: {currentSliceIndex + 1}/{totalSlices}
          </span>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={handlePreviousSlice} disabled={currentSliceIndex <= 0}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Slider
              value={currentSliceIndex}
              onChange={(e) => handleSliceChange([parseInt(e.target.value)])}
              max={Math.max(0, totalSlices - 1)}
              min={0}
              step={1}
              className="w-[200px]"
            />
            <Button variant="ghost" size="icon" onClick={handleNextSlice} disabled={currentSliceIndex >= totalSlices - 1}>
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
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
            <div className="text-white">Loading DICOM viewer...</div>
          </div>
        )}
        
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
            <div className="bg-card p-4 rounded-lg max-w-md">
              <h3 className="font-semibold text-destructive">Error</h3>
              <p>{error}</p>
              <p className="text-sm text-muted-foreground mt-2">
                This may be due to browser compatibility issues with the Cornerstone.js library.
              </p>
              <div className="mt-4 flex justify-between">
                <Button variant="default" onClick={() => setError(null)}>Retry</Button>
                <Button variant="outline" onClick={() => window.location.reload()}>Reload Page</Button>
              </div>
            </div>
          </div>
        )}
        
        {/* Fallback image when we encounter errors with Cornerstone */}
        {error && (
          <div className="w-full h-full flex items-center justify-center">
            <img
              src="/ct-chest-scan-axial-view.jpg"
              alt="DICOM Scan Fallback"
              className="max-h-[80%] max-w-[80%] object-contain opacity-50"
            />
          </div>
        )}
        
        <div 
          ref={elementRef}
          className="cornerstone-element h-full w-full"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />
        
        {/* HUD overlay */}
        <div className="absolute bottom-4 left-4 text-white text-xs bg-black/50 px-3 py-2 rounded-md">
          <div>Window: L:{windowLevel} W:{windowWidth}</div>
          <div className="mt-1">Slice: {currentSliceIndex + 1}/{totalSlices}</div>
        </div>
        
        {/* Interaction instructions */}
        <div className="absolute top-4 right-4 text-white text-xs bg-black/50 px-3 py-2 rounded-md">
          <div className="mb-1">Mouse Controls:</div>
          <div>• Scroll: Navigate slices (superior → inferior)</div>
          <div>• Left Click + Drag: Adjust contrast/brightness</div>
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
                onChange={(e) => handleBrightnessChange([parseInt(e.target.value)])}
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
                onChange={(e) => handleContrastChange([parseInt(e.target.value)])}
                min={-20}
                max={20}
                step={1}
                className="w-[100px]"
              />
              <Plus className="h-3 w-3" />
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <TooltipProvider delayDuration={300}>
            {/* Tool selection buttons - only show if cornerstoneTools is fully available */}
            {cornerstoneTools && typeof cornerstoneTools.setToolActive === 'function' && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        if (elementRef.current) {
                          try {
                            cornerstoneTools.setToolActive('Wwwc', { mouseButtonMask: 1 });
                          } catch (e) {
                            console.error("Error setting Wwwc tool active:", e);
                          }
                        }
                      }}
                    >
                      Window/Level
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>Adjust window/level with left mouse button</p>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        if (elementRef.current) {
                          try {
                            cornerstoneTools.setToolActive('Zoom', { mouseButtonMask: 1 });
                          } catch (e) {
                            console.error("Error setting Zoom tool active:", e);
                          }
                        }
                      }}
                    >
                      Zoom
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>Zoom with left mouse button</p>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        if (elementRef.current) {
                          try {
                            cornerstoneTools.setToolActive('Pan', { mouseButtonMask: 1 });
                          } catch (e) {
                            console.error("Error setting Pan tool active:", e);
                          }
                        }
                      }}
                    >
                      Pan
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>Pan with left mouse button</p>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        if (elementRef.current) {
                          try {
                            cornerstoneTools.setToolActive('StackScroll', { mouseButtonMask: 1 });
                          } catch (e) {
                            console.error("Error setting StackScroll tool active:", e);
                          }
                        }
                      }}
                    >
                      Scroll
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>Scroll through slices with left mouse button</p>
                  </TooltipContent>
                </Tooltip>
              </>
            )}
          </TooltipProvider>
        </div>
      </div>
    </div>
  )
}