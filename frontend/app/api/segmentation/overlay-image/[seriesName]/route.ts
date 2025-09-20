import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// Force dynamic to prevent static optimization issues when reading from filesystem
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { seriesName: string } }
) {
  try {
    const seriesName = params.seriesName;
    
    // Path to the series overlay image
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const overlayPath = join(examplesPath, seriesName, 'overlay_not_squashed.png');

    console.log('[API] Series overlay image requested for:', seriesName);
    console.log('[API] Looking for overlay at:', overlayPath);

    if (!existsSync(overlayPath)) {
      console.log('[API] Series overlay image not found');
      return NextResponse.json(
        { error: `Overlay image not found for series ${seriesName}` },
        { status: 404 }
      );
    }

    const imageData = await readFile(overlayPath);

    console.log('[API] Series overlay image loaded successfully');

    return new NextResponse(new Uint8Array(imageData), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[API] Error loading series overlay image:', error);
    return NextResponse.json(
      { error: 'Failed to load series overlay image' },
      { status: 500 }
    );
  }
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: { seriesName: string } }
) {
  try {
    const seriesName = params.seriesName;
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const overlayPath = join(examplesPath, seriesName, 'overlay_not_squashed.png');

    if (!existsSync(overlayPath)) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
      },
    });
  } catch (error) {
    return new NextResponse(null, { status: 500 });
  }
}