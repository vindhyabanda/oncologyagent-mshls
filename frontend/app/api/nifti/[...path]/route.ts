import fs from 'fs';
import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { getDataPath } from '../../../../lib/data-validation';
import { validateDataMount } from '../../../../lib/server-validation';

export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
): Promise<NextResponse> {
  try {
    // Validate data mount first
    const mountValidation = validateDataMount();
    if (!mountValidation.valid) {
      console.error('NIfTI API: Data mount validation failed:', mountValidation.message);
      return NextResponse.json({ 
        error: 'Data mount not available',
        details: mountValidation.message 
      }, { status: 503 });
    }

    const pathSegments = params.path;
    
    // Handle different types of requests:
    // /api/nifti/PAT40121/series_1 -> serve NIfTI file
    // /api/nifti/PAT40121/series_1/overlay -> serve overlay file
    // /api/nifti/PAT40121/series_1/metrics -> serve metrics JSON
    
    if (pathSegments.length < 2) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
    }

    const patientId = pathSegments[0];
    const seriesPath = pathSegments[1]; // e.g., "series_1"
    const fileType = pathSegments[2]; // undefined, "overlay", or "metrics"

    // Base directory for NIfTI outputs - use centralized data path function
    const dataPath = getDataPath();
    const baseDir = path.join(dataPath, patientId, seriesPath);
    
    let filePath: string;
    let contentType: string;

    if (!fileType) {
      // Serve the main NIfTI file - need to find the actual file name
      const seriesNumber = seriesPath.replace('series_', '');
      const possibleFiles = [
        `${seriesNumber}_body_axial_50.nii.gz`,
        `${seriesNumber}_lung_axial_50.nii.gz`,
        `${seriesNumber}_body_vol_10.nii.gz`,
        `${seriesNumber}_body_coronal_5000.nii.gz`,
        `${seriesNumber}_body_sagittal_5000.nii.gz`,
        `${seriesNumber}_lung_vol_10.nii.gz`,
        `${seriesNumber}_lung_ax-mip_10000.nii.gz`,
        `${patientId}_${seriesPath}.nii.gz`  // fallback to expected pattern
      ];
      
      // Find the first file that exists
      filePath = '';
      for (const fileName of possibleFiles) {
        const testPath = path.join(baseDir, fileName);
        if (fs.existsSync(testPath)) {
          filePath = testPath;
          break;
        }
      }
      
      if (!filePath) {
        console.log(`No NIfTI file found in: ${baseDir}`);
        console.log(`Data path: ${dataPath}`);
        console.log(`Tried files:`, possibleFiles);
        return NextResponse.json({ error: 'NIfTI file not found' }, { status: 404 });
      }
      
      contentType = 'application/octet-stream';
    } else if (fileType === 'overlay') {
      // Serve the overlay file from overlays subdirectory
      filePath = path.join(baseDir, 'overlays', `${patientId}_${seriesPath}_segmentation.nii.gz`);
      contentType = 'application/octet-stream';
    } else if (fileType === 'metrics') {
      // Serve the metrics JSON from overlays subdirectory
      filePath = path.join(baseDir, 'overlays', `${patientId}_${seriesPath}_metrics.json`);
      contentType = 'application/json';
    } else {
      return NextResponse.json({ error: 'Invalid file type' }, { status: 400 });
    }

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      console.log(`File not found: ${filePath}`);
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    // Get file stats
    const stats = fs.statSync(filePath);
    
    // For JSON files, read and return as JSON
    if (fileType === 'metrics') {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const metrics = JSON.parse(content);
        return NextResponse.json(metrics);
      } catch (error) {
        console.error('Error reading metrics file:', error);
        return NextResponse.json({ error: 'Error reading metrics' }, { status: 500 });
      }
    }

    // For binary files (NIfTI), stream the file
    const fileBuffer = fs.readFileSync(filePath);
    
    const response = new NextResponse(fileBuffer);
    response.headers.set('Content-Type', contentType);
    response.headers.set('Content-Length', stats.size.toString());
    response.headers.set('Content-Disposition', `attachment; filename="${path.basename(filePath)}"`);
    
    // Add CORS headers
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type');

    return response;

  } catch (error) {
    console.error('Error serving NIfTI file:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: { path: string[] } }
): Promise<NextResponse> {
  try {
    // Validate data mount first
    const mountValidation = validateDataMount();
    if (!mountValidation.valid) {
      return new NextResponse(null, { status: 503 });
    }

    const pathSegments = params.path;
    
    if (pathSegments.length < 2) {
      return new NextResponse(null, { status: 400 });
    }

    const patientId = pathSegments[0];
    const seriesPath = pathSegments[1];
    const fileType = pathSegments[2];

    // Use the same data path configuration as GET handler
    const dataPath = getDataPath();
    const baseDir = path.join(dataPath, patientId, seriesPath);
    
    let filePath: string;

    if (!fileType) {
      // Check for main NIfTI file - try different naming patterns
      const seriesNumber = seriesPath.replace('series_', '');
      const possibleFiles = [
        `${seriesNumber}_body_axial_50.nii.gz`,
        `${seriesNumber}_lung_axial_50.nii.gz`,
        `${seriesNumber}_body_vol_10.nii.gz`,
        `${seriesNumber}_body_coronal_5000.nii.gz`,
        `${seriesNumber}_body_sagittal_5000.nii.gz`,
        `${seriesNumber}_lung_vol_10.nii.gz`,
        `${seriesNumber}_lung_ax-mip_10000.nii.gz`,
        `${patientId}_${seriesPath}.nii.gz`
      ];
      
      // Find the first file that exists
      filePath = '';
      for (const fileName of possibleFiles) {
        const testPath = path.join(baseDir, fileName);
        if (fs.existsSync(testPath)) {
          filePath = testPath;
          break;
        }
      }
      
      if (!filePath) {
        return new NextResponse(null, { status: 404 });
      }
    } else if (fileType === 'overlay') {
      filePath = path.join(baseDir, 'overlays', `${patientId}_${seriesPath}_segmentation.nii.gz`);
    } else if (fileType === 'metrics') {
      filePath = path.join(baseDir, 'overlays', `${patientId}_${seriesPath}_metrics.json`);
    } else {
      return new NextResponse(null, { status: 400 });
    }

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return new NextResponse(null, { status: 404 });
    }

    const stats = fs.statSync(filePath);
    
    const response = new NextResponse(null, { status: 200 });
    response.headers.set('Content-Length', stats.size.toString());
    response.headers.set('Access-Control-Allow-Origin', '*');

    return response;

  } catch (error) {
    console.error('Error checking NIfTI file:', error);
    return new NextResponse(null, { status: 500 });
  }
}

export async function OPTIONS(): Promise<NextResponse> {
  const response = new NextResponse(null, { status: 200 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type');
  return response;
}