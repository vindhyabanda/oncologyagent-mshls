import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

export async function GET(request: NextRequest) {
  try {
    // Path to the segmentation NIfTI file in medimage_parse examples folder
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const segmentationPath = join(examplesPath, 'segmentation_output.nii.gz');

    console.log('[API] Segmentation data requested');
    console.log('[API] Looking for segmentation at:', segmentationPath);

    if (!existsSync(segmentationPath)) {
      console.log('[API] Segmentation data not found');
      return NextResponse.json(
        { error: 'Segmentation data not found' },
        { status: 404 }
      );
    }

    const segmentationData = await readFile(segmentationPath);

    console.log('[API] Segmentation data loaded successfully');

    return new NextResponse(new Uint8Array(segmentationData), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment; filename="segmentation_output.nii.gz"',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[API] Error loading segmentation data:', error);
    return NextResponse.json(
      { error: 'Failed to load segmentation data' },
      { status: 500 }
    );
  }
}

export async function HEAD(request: NextRequest) {
  try {
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const segmentationPath = join(examplesPath, 'segmentation_output.nii.gz');

    if (!existsSync(segmentationPath)) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
      },
    });
  } catch (error) {
    return new NextResponse(null, { status: 500 });
  }
}