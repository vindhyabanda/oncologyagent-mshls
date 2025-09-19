import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

export async function GET(request: NextRequest) {
  try {
    // Path to the medimage_parse examples folder
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const metricsPath = join(examplesPath, 'metrics.json');

    console.log('[API] Segmentation metrics requested');
    console.log('[API] Looking for metrics at:', metricsPath);

    if (!existsSync(metricsPath)) {
      console.log('[API] Metrics file not found');
      return NextResponse.json(
        { error: 'Segmentation metrics not found' },
        { status: 404 }
      );
    }

    const metricsData = await readFile(metricsPath, 'utf-8');
    const metrics = JSON.parse(metricsData);

    console.log('[API] Metrics loaded successfully');

    return NextResponse.json(metrics, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[API] Error loading segmentation metrics:', error);
    return NextResponse.json(
      { error: 'Failed to load segmentation metrics' },
      { status: 500 }
    );
  }
}