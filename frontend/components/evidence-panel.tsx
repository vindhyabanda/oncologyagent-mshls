"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Plus, FileText, User, Calendar, Edit, Trash2 } from "lucide-react"

interface EvidencePanelProps {
  patientId: string
}

// Mock evidence data
const evidenceItems = [
  {
    id: 1,
    type: "clinical",
    title: "Primary Tumor Assessment",
    content:
      "CT imaging shows a 4.2 cm mass in the right upper lobe with pleural invasion. Consistent with T2 classification.",
    author: "Dr. Sarah Johnson",
    date: "2024-01-15",
    source: "CT_Chest_2024-01-15.dcm",
  },
  {
    id: 2,
    type: "pathology",
    title: "Lymph Node Analysis",
    content:
      "Biopsy of right hilar lymph node positive for adenocarcinoma. Single node involvement supports N1 classification.",
    author: "Dr. Michael Chen",
    date: "2024-01-14",
    source: "Pathology_Report_2024-01-14.pdf",
  },
  {
    id: 3,
    type: "imaging",
    title: "Metastasis Evaluation",
    content:
      "PET-CT scan shows no evidence of distant metastases. Liver, brain, and bone appear normal. M0 classification.",
    author: "Dr. Sarah Johnson",
    date: "2024-01-13",
    source: "PET_Scan_2024-01-13.dcm",
  },
]

export function EvidencePanel({ patientId }: EvidencePanelProps) {
  const [evidence, setEvidence] = useState(evidenceItems)
  const [newEvidence, setNewEvidence] = useState({
    title: "",
    content: "",
    type: "clinical",
  })
  const [showAddForm, setShowAddForm] = useState(false)

  const addEvidence = () => {
    if (newEvidence.title && newEvidence.content) {
      const newItem = {
        id: evidence.length + 1,
        ...newEvidence,
        author: "Dr. Current User",
        date: new Date().toISOString().split("T")[0],
        source: "Manual Entry",
      }
      setEvidence([newItem, ...evidence])
      setNewEvidence({ title: "", content: "", type: "clinical" })
      setShowAddForm(false)
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case "clinical":
        return "bg-blue-100 text-blue-800 border-blue-200"
      case "pathology":
        return "bg-purple-100 text-purple-800 border-purple-200"
      case "imaging":
        return "bg-green-100 text-green-800 border-green-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  return (
    <div className="space-y-6">
      {/* Evidence Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Evidence Tracking
              </CardTitle>
              <CardDescription>
                Patient ID: {patientId} - {evidence.length} evidence items recorded
              </CardDescription>
            </div>
            <Button onClick={() => setShowAddForm(!showAddForm)} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Evidence
            </Button>
          </div>
        </CardHeader>

        {showAddForm && (
          <CardContent className="border-t">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  placeholder="Evidence title..."
                  value={newEvidence.title}
                  onChange={(e) => setNewEvidence((prev) => ({ ...prev, title: e.target.value }))}
                />
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                  value={newEvidence.type}
                  onChange={(e) => setNewEvidence((prev) => ({ ...prev, type: e.target.value }))}
                >
                  <option value="clinical">Clinical</option>
                  <option value="pathology">Pathology</option>
                  <option value="imaging">Imaging</option>
                </select>
              </div>
              <Textarea
                placeholder="Evidence details and findings..."
                value={newEvidence.content}
                onChange={(e) => setNewEvidence((prev) => ({ ...prev, content: e.target.value }))}
                rows={3}
              />
              <div className="flex gap-2">
                <Button onClick={addEvidence}>Add Evidence</Button>
                <Button variant="outline" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Evidence List */}
      <Card>
        <CardHeader>
          <CardTitle>Evidence Items</CardTitle>
          <CardDescription>Chronological record of staging evidence and clinical findings</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[600px]">
            <div className="space-y-4">
              {evidence.map((item, index) => (
                <div key={item.id}>
                  <div className="flex items-start gap-4 p-4 rounded-lg border bg-card">
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold">{item.title}</h4>
                        <div className="flex items-center gap-2">
                          <Badge className={getTypeColor(item.type)}>{item.type}</Badge>
                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                            <Edit className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      <p className="text-sm text-muted-foreground leading-relaxed">{item.content}</p>

                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {item.author}
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {item.date}
                        </div>
                        <div className="flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          {item.source}
                        </div>
                      </div>
                    </div>
                  </div>
                  {index < evidence.length - 1 && <Separator className="my-4" />}
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Evidence Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Evidence Summary</CardTitle>
          <CardDescription>Key staging evidence for final determination</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="font-medium text-blue-900 mb-2">Primary Tumor (T)</div>
              <div className="text-sm text-blue-700">4.2 cm mass with pleural invasion → T2</div>
            </div>
            <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
              <div className="font-medium text-purple-900 mb-2">Regional Nodes (N)</div>
              <div className="text-sm text-purple-700">Single hilar lymph node positive → N1</div>
            </div>
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="font-medium text-green-900 mb-2">Distant Metastasis (M)</div>
              <div className="text-sm text-green-700">No distant metastases detected → M0</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
