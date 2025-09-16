"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function DiagnosticPageSimple() {
  const [activeSection, setActiveSection] = useState("summary");

  return (
    <div className="container mx-auto p-6 space-y-6">
      <h1 className="text-3xl font-bold">Cornerstone.js Diagnostic Page</h1>
      <p className="text-muted-foreground">
        This page helps diagnose issues with Cornerstone.js and DICOM viewing.
      </p>
      
      <div className="flex gap-2 mb-4">
        <Button 
          variant={activeSection === "summary" ? "default" : "outline"}
          onClick={() => setActiveSection("summary")}
        >
          Summary
        </Button>
        <Button 
          variant={activeSection === "environment" ? "default" : "outline"}
          onClick={() => setActiveSection("environment")}
        >
          Environment
        </Button>
        <Button 
          variant={activeSection === "basic-test" ? "default" : "outline"}
          onClick={() => setActiveSection("basic-test")}
        >
          Basic Test
        </Button>
      </div>
      
      {activeSection === "summary" && (
        <Card>
          <CardHeader>
            <CardTitle>Diagnostic Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>
              The OncoAgent application uses Cornerstone.js to view DICOM medical images.
              If you're experiencing issues with DICOM viewing, this page can help identify
              the problem.
            </p>
            
            <div className="space-y-2">
              <h3 className="font-medium">Common Issues:</h3>
              <ul className="list-disc pl-6 space-y-1">
                <li>
                  <strong>Browser Compatibility</strong>: Cornerstone.js requires WebGL support
                  and may have issues with certain browsers or older versions.
                </li>
                <li>
                  <strong>Library Compatibility</strong>: The cornerstone-tools library must be
                  compatible with the cornerstone-core version.
                </li>
                <li>
                  <strong>CORS Issues</strong>: DICOM files must be served with proper CORS headers
                  if they're loaded from a different origin.
                </li>
                <li>
                  <strong>File Access</strong>: The application must have permission to access
                  the DICOM files.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
      
      {activeSection === "environment" && (
        <Card>
          <CardHeader>
            <CardTitle>Browser Environment</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Environment checking temporarily disabled due to tabs component issues.</p>
          </CardContent>
        </Card>
      )}
      
      {activeSection === "basic-test" && (
        <Card>
          <CardHeader>
            <CardTitle>Basic Cornerstone Test</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Basic testing temporarily disabled due to component issues.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}