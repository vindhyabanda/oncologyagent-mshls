// This file will be used to test Cornerstone availability in the browser
"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export default function CornerstoneTest() {
  const [status, setStatus] = useState<{ [key: string]: string }>({});
  const [loaded, setLoaded] = useState(false);

  const testCornerstone = async () => {
    setStatus({ ...status, testing: "Testing Cornerstone libraries..." });
    
    try {
      // Test cornerstone-core
      try {
        const cornerstoneModule = await import('cornerstone-core');
        const cornerstone = cornerstoneModule.default || cornerstoneModule;
        setStatus(prev => ({ ...prev, core: `Cornerstone Core loaded: ${!!cornerstone}` }));
      } catch (e: any) {
        setStatus(prev => ({ ...prev, core: `Error loading Cornerstone Core: ${e.message}` }));
      }
      
      // Test cornerstone-tools
      try {
        const cornerstoneToolsModule = await import('cornerstone-tools');
        const cornerstoneTools = cornerstoneToolsModule.default || cornerstoneToolsModule;
        setStatus(prev => ({ ...prev, tools: `Cornerstone Tools loaded: ${!!cornerstoneTools}` }));
      } catch (e: any) {
        setStatus(prev => ({ ...prev, tools: `Error loading Cornerstone Tools: ${e.message}` }));
      }
      
      // Test cornerstone-wado-image-loader
      try {
        const cornerstoneWADOImageLoaderModule = await import('cornerstone-wado-image-loader');
        const cornerstoneWADOImageLoader = cornerstoneWADOImageLoaderModule.default || cornerstoneWADOImageLoaderModule;
        setStatus(prev => ({ ...prev, wado: `Cornerstone WADO Image Loader loaded: ${!!cornerstoneWADOImageLoader}` }));
      } catch (e: any) {
        setStatus(prev => ({ ...prev, wado: `Error loading Cornerstone WADO Image Loader: ${e.message}` }));
      }
      
      // Test dicom-parser
      try {
        const dicomParserModule = await import('dicom-parser');
        const dicomParser = dicomParserModule.default || dicomParserModule;
        setStatus(prev => ({ ...prev, parser: `DICOM Parser loaded: ${!!dicomParser}` }));
      } catch (e: any) {
        setStatus(prev => ({ ...prev, parser: `Error loading DICOM Parser: ${e.message}` }));
      }
      
      setLoaded(true);
      setStatus(prev => ({ ...prev, testing: "Completed testing all libraries" }));
    } catch (error: any) {
      setStatus(prev => ({ ...prev, testing: `Error testing: ${error.message}` }));
    }
  };
  
  useEffect(() => {
    // Automatically run the test when the component mounts
    testCornerstone();
  }, []);
  
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Cornerstone.js Test Page</h1>
      <div className="p-4 border rounded-md bg-muted">
        <h2 className="text-xl mb-4">Library Status</h2>
        {Object.entries(status).map(([key, value]) => (
          <div key={key} className="mb-2">
            <span className="font-medium">{key}: </span>
            <span>{value}</span>
          </div>
        ))}
      </div>
      <Button onClick={testCornerstone}>Run Test Again</Button>
      
      {loaded && (
        <div className="p-4 border rounded-md">
          <h2 className="text-xl mb-4">Next Steps</h2>
          <p>
            If all libraries are loading successfully but Cornerstone still isn't working, there might be:
          </p>
          <ul className="list-disc pl-6 mt-2 space-y-1">
            <li>An initialization issue with the browser environment</li>
            <li>A DOM element issue (Cornerstone requires a valid DOM element to render to)</li>
            <li>A compatibility issue with your browser</li>
            <li>A conflict with Next.js or React</li>
          </ul>
          <p className="mt-4">
            Check the browser console for more detailed error messages.
          </p>
        </div>
      )}
    </div>
  );
}