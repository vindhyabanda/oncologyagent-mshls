import { NextRequest, NextResponse } from 'next/server';
import { readdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

export async function GET(request: NextRequest) {
  try {
    // Path to the medimage_parse examples folder
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');

    console.log('[API] Available series requested');
    console.log('[API] Looking in examples directory:', examplesPath);

    if (!existsSync(examplesPath)) {
      console.log('[API] Examples directory not found');
      return NextResponse.json([], {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
        },
      });
    }

    // Read directory contents
    const items = await readdir(examplesPath, { withFileTypes: true });
    
    // Filter for directories that contain metrics.json (indicating processed series)
    const series = [];
    for (const item of items) {
      if (item.isDirectory()) {
        const metricsPath = join(examplesPath, item.name, 'metrics.json');
        if (existsSync(metricsPath)) {
          series.push(item.name);
        }
      }
    }

    console.log('[API] Found series:', series);

    return NextResponse.json(series, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[API] Error loading available series:', error);
    return NextResponse.json([], {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
}