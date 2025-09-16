"use client"

import React, { Component, ErrorInfo, ReactNode } from "react"

interface ErrorBoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error?: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Update state so the next render will show the fallback UI
    console.error("ErrorBoundary caught an error in getDerivedStateFromError:", error)
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // You can also log the error to an error reporting service
    console.error("ErrorBoundary caught an error in componentDidCatch:", error)
    console.error("Error details:", errorInfo)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      console.log("Rendering fallback UI due to error:", this.state.error?.message)
      // You can render any custom fallback UI
      return this.props.fallback
    }

    return this.props.children
  }
}