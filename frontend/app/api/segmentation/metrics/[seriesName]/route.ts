import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

export async function GET(
  request: NextRequest,
  { params }: { params: { seriesName: string } }
) {
  try {
    const seriesName = params.seriesName;
    
    // Path to the specific series metrics file
    const examplesPath = join(process.cwd(), '..', 'medimage_parse', 'examples');
    const metricsPath = join(examplesPath, seriesName, 'metrics.json');

    console.log('[API] Series metrics requested for:', seriesName);
    console.log('[API] Looking for metrics at:', metricsPath);

    if (!existsSync(metricsPath)) {
      console.log('[API] Series metrics file not found');
      return NextResponse.json(
        { error: `Segmentation metrics not found for series ${seriesName}` },
        { status: 404 }
      );
    }

    const metricsData = await readFile(metricsPath, 'utf-8');
    const metrics = JSON.parse(metricsData);

    console.log('[API] Series metrics loaded successfully');

    return NextResponse.json(metrics, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[API] Error loading series metrics:', error);
    return NextResponse.json(
      { error: 'Failed to load series metrics' },
      { status: 500 }
    );
  }
}