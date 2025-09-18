import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    console.log('DICOM API: Received request for path:', params.path)
    
    // Reconstruct the file path
    const filePath = params.path.join('/')
    console.log('DICOM API: Reconstructed file path:', filePath)
    
    // Get the absolute path to the DICOM files directory
    const dicomDir = path.join(process.cwd(), '..', 'dicom')
    const fullPath = path.join(dicomDir, filePath)
    console.log('DICOM API: Full path:', fullPath)
    console.log('DICOM API: DICOM directory:', dicomDir)
    
    // Security check: ensure the path is within the DICOM files directory
    const resolvedPath = path.resolve(fullPath)
    const resolvedDicomDir = path.resolve(dicomDir)
    
    if (!resolvedPath.startsWith(resolvedDicomDir)) {
      console.log('DICOM API: Security check failed')
      return new NextResponse('Forbidden', { status: 403 })
    }

    // Check if file exists
    if (!fs.existsSync(fullPath)) {
      console.log('DICOM API: File not found:', fullPath)
      // List directory contents for debugging
      try {
        const dirContents = fs.readdirSync(path.dirname(fullPath))
        console.log('DICOM API: Directory contents:', dirContents)
      } catch (e) {
        console.log('DICOM API: Could not read directory')
      }
      return new NextResponse('File not found', { status: 404 })
    }

    console.log('DICOM API: File exists, reading...')
    // Read the file
    const fileBuffer = fs.readFileSync(fullPath)
    console.log('DICOM API: File read successfully, size:', fileBuffer.length)
    
    // Set appropriate headers for DICOM files
    const headers = new Headers()
    headers.set('Content-Type', 'application/dicom')
    headers.set('Access-Control-Allow-Origin', '*')
    headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    headers.set('Content-Length', fileBuffer.length.toString())
    
    console.log('DICOM API: Sending file response')
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: headers,
    })
  } catch (error) {
    console.error('DICOM API: Error serving DICOM file:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}

export async function OPTIONS() {
  // Handle preflight requests
  const headers = new Headers()
  headers.set('Access-Control-Allow-Origin', '*')
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  
  return new NextResponse(null, {
    status: 200,
    headers: headers,
  })
}