import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import path from 'path'

export async function POST(request: NextRequest) {
  try {
    const { patientId } = await request.json()
    
    if (!patientId) {
      return NextResponse.json({ error: 'Patient ID is required' }, { status: 400 })
    }

    console.log(`Processing NIfTI generation for patient: ${patientId}`)

    // Path to the Python script
    const scriptPath = path.join(process.cwd(), '..', 'medimage_parse', 'medimage_parser_ux.py')
    
    // Create a promise to handle the Python execution
    const processingResult = await new Promise((resolve, reject) => {
      // Use a simpler approach with a direct script execution
      const pythonCode = `
import sys
import os
sys.path.append(r'${path.join(process.cwd(), '..', 'medimage_parse').replace(/\\/g, '\\\\')}')
try:
    from medimage_parser_ux import process_single_patient
    print("Starting processing for patient: ${patientId}")
    result = process_single_patient('${patientId}')
    if result:
        print(f"SUCCESS: Processed {result.get('series_count', 0)} series for patient ${patientId}")
        print("PROCESSING_COMPLETE")
    else:
        print("ERROR: No result returned from processing")
        print("PROCESSING_COMPLETE")
except Exception as e:
    print(f"ERROR: {str(e)}")
    print("PROCESSING_COMPLETE")
`
      
      const pythonProcess = spawn('python', ['-c', pythonCode], {
        cwd: path.join(process.cwd(), '..', 'medimage_parse'),
        env: { ...process.env },
        stdio: ['pipe', 'pipe', 'pipe']
      })

      let output = ''
      let errorOutput = ''

      pythonProcess.stdout.on('data', (data) => {
        const dataStr = data.toString()
        output += dataStr
        console.log('Python stdout:', dataStr)
      })

      pythonProcess.stderr.on('data', (data) => {
        const dataStr = data.toString()
        errorOutput += dataStr
        console.error('Python stderr:', dataStr)
      })

      pythonProcess.on('close', (code) => {
        console.log(`Python process exited with code ${code}`)
        
        if (code === 0 && output.includes('PROCESSING_COMPLETE')) {
          if (output.includes('SUCCESS:')) {
            resolve({ success: true, output })
          } else {
            resolve({ success: false, error: 'Processing failed', output, errorOutput })
          }
        } else {
          reject({ success: false, error: `Process failed with code ${code}`, output, errorOutput })
        }
      })

      pythonProcess.on('error', (error) => {
        console.error('Failed to start Python process:', error)
        reject({ success: false, error: error.message })
      })

      // Set a timeout for the process (10 minutes instead of 5)
      setTimeout(() => {
        pythonProcess.kill()
        reject({ success: false, error: 'Processing timeout (10 minutes)' })
      }, 10 * 60 * 1000)
    })

    return NextResponse.json(processingResult)

  } catch (error: any) {
    console.error('Error in NIfTI processing:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Internal server error', 
        details: error.message 
      }, 
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({ 
    message: 'NIfTI Processing API', 
    usage: 'POST with { patientId: "PAT41377" }' 
  })
}