import fs from 'fs';
import { NextResponse } from 'next/server';
import path from 'path';
import { logDataMountStatus, validateDataMount } from '../../../../lib/server-validation';

export async function GET(): Promise<NextResponse> {
  try {
    // Validate the data mount
    const validation = validateDataMount();
    
    // Log status to console for debugging
    logDataMountStatus();
    
    let patientCount = 0;
    let totalFiles = 0;
    const patients: string[] = [];
    
    if (validation.valid) {
      try {
        // Count available patients and files
        const entries = fs.readdirSync(validation.path);
        for (const entry of entries) {
          const entryPath = path.join(validation.path, entry);
          const stat = fs.statSync(entryPath);
          if (stat.isDirectory()) {
            patients.push(entry);
            patientCount++;
            
            // Count series in this patient directory
            try {
              const seriesEntries = fs.readdirSync(entryPath);
              totalFiles += seriesEntries.length;
            } catch (err) {
              console.warn(`Could not read patient directory ${entry}:`, err);
            }
          }
        }
      } catch (err) {
        console.warn('Could not scan data directory:', err);
      }
    }
    
    const healthStatus = {
      status: validation.valid ? 'healthy' : 'unhealthy',
      message: validation.message,
      dataPath: validation.path,
      mountPoint: '/app/data/nifti_output',
      expectedSource: '/home/azureuser/data/hack2025oncoagent/protege/imaging_output',
      patientCount,
      totalSeriesCount: totalFiles,
      availablePatients: patients,
      timestamp: new Date().toISOString(),
      environment: {
        NIFTI_DATA_PATH: process.env.NIFTI_DATA_PATH,
        NODE_ENV: process.env.NODE_ENV
      }
    };
    
    const statusCode = validation.valid ? 200 : 503;
    
    return NextResponse.json(healthStatus, { status: statusCode });
    
  } catch (error) {
    return NextResponse.json({
      status: 'error',
      message: 'Health check failed',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}