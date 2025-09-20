import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// Force dynamic to prevent Next.js from attempting to statically optimize this
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    // Path to the overlay image in medimage_parse examples folder
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const overlayPath = join(examplesPath, 'overlay_not_squashed.png');

    console.log('[API] Overlay image requested');
    console.log('[API] Looking for overlay at:', overlayPath);

    if (!existsSync(overlayPath)) {
      console.log('[API] Overlay image not found');
      return NextResponse.json(
        { error: 'Overlay image not found' },
        { status: 404 }
      );
    }

    const imageData = await readFile(overlayPath);

    console.log('[API] Overlay image loaded successfully');

    return new NextResponse(new Uint8Array(imageData), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[API] Error loading overlay image:', error);
    return NextResponse.json(
      { error: 'Failed to load overlay image' },
      { status: 500 }
    );
  }
}

export async function HEAD(request: NextRequest) {
  try {
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const overlayPath = join(examplesPath, 'overlay_not_squashed.png');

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