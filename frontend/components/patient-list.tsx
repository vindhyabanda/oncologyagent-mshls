"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, FileText, Calendar, User, ArrowRight } from "lucide-react"
import Link from "next/link"

const patients = [
  {
    id: "PAT40121",
    name: "Emily Carter",
    age: 65,
    stage: "T1N0M0",
    lastUpdate: "2024-09-16",
    status: "pending",
    filesCount: 4,
  },
  {
    id: "PAT41377",
    name: "Michael Thompson",
    age: 62,
    stage: "T3N0M0",
    lastUpdate: "2024-09-18",
    status: "pending",
    filesCount: 6,
  },
  {
    id: "PAT10001",
    name: "John Smith",
    age: 67,
    stage: "T2N1M0",
    lastUpdate: "2024-01-15",
    status: "pending",
    filesCount: 3,
  },
  {
    id: "PAT10002",
    name: "Maria Garcia",
    age: 54,
    stage: "T1N0M0",
    lastUpdate: "2024-01-14",
    status: "completed",
    filesCount: 7,
  },
  {
    id: "PAT10003",
    name: "Robert Johnson",
    age: 72,
    stage: "T3N0M0",
    lastUpdate: "2024-01-13",
    status: "in-review",
    filesCount: 5,
  },
  {
    id: "PAT10004",
    name: "Lisa Chen",
    age: 45,
    stage: "Pending",
    lastUpdate: "2024-01-12",
    status: "pending",
    filesCount: 2,
  },
]

interface PatientListProps {
  onPatientSelect?: (patientId: string) => void
}

export function PatientList({ onPatientSelect }: PatientListProps) {
  const [searchTerm, setSearchTerm] = useState("")

  const filteredPatients = patients.filter(
    (patient) =>
      patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.id.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800 border-green-200"
      case "in-review":
        return "bg-blue-100 text-blue-800 border-blue-200"
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const handlePatientSelect = (patientId: string) => {
    if (onPatientSelect) {
      onPatientSelect(patientId)
    }
  }

  return (
    <div className="space-y-6">
      {/* Patient List Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                NSCLC Patient Management
              </CardTitle>
              <CardDescription>
                Select a patient to access their staging workspace with file uploads and analysis tools
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Search Bar */}
          <div className="flex items-center gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search patients by name or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Patient Table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Age</TableHead>
                  <TableHead>Current Stage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Files</TableHead>
                  <TableHead>Last Update</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPatients.map((patient) => (
                  <TableRow key={patient.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{patient.id}</TableCell>
                    <TableCell>{patient.name}</TableCell>
                    <TableCell>{patient.age}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {patient.stage}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(patient.status)}>{patient.status.replace("-", " ")}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span>{patient.filesCount}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{patient.lastUpdate}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Link href={`/staging/${patient.id}`} passHref>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-2 bg-transparent"
                          onClick={() => handlePatientSelect(patient.id)}
                        >
                          Open Workspace
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
