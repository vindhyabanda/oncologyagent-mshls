"use client"
import React from 'react'
import { Activity } from 'lucide-react'
import Link from 'next/link'

interface HeaderProps {
  title: string
  subtitle?: string
  patientId?: string
  showBack?: boolean
  backHref?: string
}

export default function Header({ title, subtitle, patientId, showBack = false, backHref = "/" }: HeaderProps) {
  return (
    <header className="border-b border-border bg-card/80 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-8 py-5">
        <div className="flex items-center justify-between gap-8">
          <div className="flex items-center gap-6 min-w-0">
            {showBack && (
              <Link href={backHref} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                ← Patients
              </Link>
            )}
            <Activity className="h-9 w-9 text-primary shrink-0" />
            <div className="space-y-1">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">{title}</h1>
              <p className="text-sm text-muted-foreground truncate">
                {patientId ? `Patient ${patientId}` : subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 pl-6 border-l border-border">
            <div className="text-right leading-tight">
              <p className="text-sm font-semibold text-foreground">Dr. Sarah Johnson</p>
              <p className="text-xs text-muted-foreground">Oncology Dept.</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
