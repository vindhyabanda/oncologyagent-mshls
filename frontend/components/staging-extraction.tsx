"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { Brain, Play, CheckCircle, AlertCircle, Copy } from "lucide-react"

interface StagingExtractionProps {
  selectedFile: {
    id: number
    name: string
    type: string
    size: string
  }
}

export function StagingExtraction({ selectedFile }: StagingExtractionProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [extractedData, setExtractedData] = useState<any>(null)

  const startExtraction = () => {
    setIsProcessing(true)
    setProgress(0)

    // Simulate AI processing
    const interval = setInterval(() => {
      setProgress((prev) => {
        const newProgress = Math.min(prev + Math.random() * 20, 100)
        if (newProgress === 100) {
          clearInterval(interval)
          setIsProcessing(false)
          // Mock extracted data
          setExtractedData({
            tnm: {
              t: "T2",
              n: "N1",
              m: "M0",
            },
            stage: "IIB",
            confidence: 0.92,
            findings: [
              "Primary tumor measures 4.2 cm in greatest dimension",
              "Single ipsilateral hilar lymph node involvement",
              "No evidence of distant metastases",
              "Tumor invades visceral pleura",
            ],
            recommendations: [
              "Consider surgical resection",
              "Evaluate for adjuvant chemotherapy",
              "Monitor for progression",
            ],
          })
        }
        return newProgress
      })
    }, 300)
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  return (
    <div className="space-y-6">
      {/* File Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            AI-Powered Staging Extraction
          </CardTitle>
          <CardDescription>
            Analyzing: {selectedFile.name} ({selectedFile.size})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Button onClick={startExtraction} disabled={isProcessing} className="gap-2">
              <Play className="h-4 w-4" />
              {isProcessing ? "Processing..." : "Start Extraction"}
            </Button>
            <Badge variant="outline">{selectedFile.type}</Badge>
          </div>

          {isProcessing && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Processing medical data...</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Extracted Results */}
      {extractedData && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* TNM Classification */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                TNM Classification
              </CardTitle>
              <CardDescription>Confidence: {(extractedData.confidence * 100).toFixed(1)}%</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-4 bg-muted/30 rounded-lg">
                    <div className="text-2xl font-bold text-primary">{extractedData.tnm.t}</div>
                    <div className="text-sm text-muted-foreground">Tumor</div>
                  </div>
                  <div className="text-center p-4 bg-muted/30 rounded-lg">
                    <div className="text-2xl font-bold text-primary">{extractedData.tnm.n}</div>
                    <div className="text-sm text-muted-foreground">Nodes</div>
                  </div>
                  <div className="text-center p-4 bg-muted/30 rounded-lg">
                    <div className="text-2xl font-bold text-primary">{extractedData.tnm.m}</div>
                    <div className="text-sm text-muted-foreground">Metastasis</div>
                  </div>
                </div>

                <div className="text-center p-4 bg-primary/10 rounded-lg border border-primary/20">
                  <div className="text-3xl font-bold text-primary mb-1">Stage {extractedData.stage}</div>
                  <div className="text-sm text-muted-foreground">Overall Stage</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Key Findings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-blue-600" />
                  Key Findings
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copyToClipboard(extractedData.findings.join("\n"))}
                  className="gap-2"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {extractedData.findings.map((finding: string, index: number) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Recommendations */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Clinical Recommendations</CardTitle>
              <CardDescription>AI-generated recommendations based on staging results</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {extractedData.recommendations.map((rec: string, index: number) => (
                  <div key={index} className="p-4 bg-accent/10 rounded-lg border border-accent/20">
                    <div className="font-medium text-accent-foreground mb-2">Recommendation {index + 1}</div>
                    <div className="text-sm text-muted-foreground">{rec}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Raw Extraction Data */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Raw Extraction Data</CardTitle>
              <CardDescription>Complete AI analysis output for review and validation</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea value={JSON.stringify(extractedData, null, 2)} readOnly className="font-mono text-xs h-32" />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
