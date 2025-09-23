"use client"

import { useEffect, useRef, useState } from 'react'
import { loadNiivue } from '../lib/niivue-loader'

interface NiivueViewerProps {
  url: string
  overlayUrl?: string
  /** Desired height in pixels for the viewer area (default 480) */
  height?: number
  /** Optional flag to make viewer take full width (default true) */
  fullWidth?: boolean
}

export default function NiivueViewer({ url, overlayUrl, height = 480, fullWidth = true }: NiivueViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<string>('idle')
  const [details, setDetails] = useState<string>('')
  const nvRef = useRef<any | null>(null)

  console.log('NiivueViewer: component rendered with props', { url, overlayUrl });

  useEffect(() => {
    let nv: any | null = null

    const init = async () => {
      setStatus('initializing')
      console.log('NiivueViewer: initializing with URL:', url)

      // Only run on client side
      if (typeof window === 'undefined') {
        setStatus('error: Server-side rendering not supported')
        return;
      }

      // Load Niivue using the utility loader
      let Niivue: any;
      try {
        console.log('NiivueViewer: loading Niivue...');
        const niivueModule = await loadNiivue();
        Niivue = niivueModule.Niivue;
        console.log('NiivueViewer: Niivue loaded successfully');
      } catch (err) {
        console.error('NiivueViewer: Failed to load Niivue:', err);
        setStatus('error: Failed to load Niivue - ' + (err as Error).message);
        return;
      }

      // First, test if we can fetch the URL
      try {
        console.log('NiivueViewer: testing URL fetch...')
        
        // Convert relative URL to absolute URL for Niivue
        const absoluteUrl = url.startsWith('http') ? url : `${window.location.origin}${url}`;
        console.log('NiivueViewer: converted URL to absolute:', absoluteUrl);
        
        const response = await fetch(absoluteUrl, { method: 'HEAD' });
        console.log('NiivueViewer: HEAD request response:', response.status, response.statusText);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch URL: ${response.status} ${response.statusText}`);
        }
      } catch (err) {
        console.error('NiivueViewer: Failed to fetch URL:', err);
        setStatus('error: Failed to fetch URL - ' + (err as Error).message);
        return;
      }

      if (!canvasRef.current) {
        console.error('NiivueViewer: canvas ref not available')
        setStatus('error: Canvas element not found')
        return
      }

      try {
  console.log('NiivueViewer: creating Niivue instance with minimal config')
  nv = new Niivue()
  nvRef.current = nv
        console.log('NiivueViewer: attaching to canvas')
        await nv.attachToCanvas(canvasRef.current)
        console.log('NiivueViewer: canvas attached successfully')
        setStatus('loading-volume')

        const mainAbsolute = url.startsWith('http') ? url : `${window.location.origin}${url}`
        const overlayAbsolute = overlayUrl ? (overlayUrl.startsWith('http') ? overlayUrl : `${window.location.origin}${overlayUrl}`) : undefined

        // Provide a synthetic name with extension so Niivue can parse format
        const mainName = (url.split('/').pop() || 'volume.nii.gz').includes('.') ? (url.split('/').pop() as string) : 'volume.nii.gz'
        const overlayName = overlayUrl ? ((overlayUrl.split('/').pop() || 'overlay.nii.gz').includes('.') ? (overlayUrl.split('/').pop() as string) : 'overlay.nii.gz') : undefined

        const mainSpec: any = {
          url: mainAbsolute,
          name: mainName,
          // Explicitly set color-map style fields to defaults to reduce internal branching
          colormap: 'gray',
          opacity: 1.0
        }
        console.log('NiivueViewer: main volume spec', mainSpec)

        try {
          await nv.addVolumesFromUrl([mainSpec])
          console.log('NiivueViewer: main volume loaded (addVolumesFromUrl)')
        } catch (primaryErr) {
          console.warn('NiivueViewer: addVolumesFromUrl failed, attempting manual fetch fallback', primaryErr)
          // Manual fallback: fetch binary then use loadVolumes (if available) or addVolume
          try {
            const ab = await (await fetch(mainAbsolute)).arrayBuffer()
            // @ts-ignore exploring internal API if exists
            if (typeof nv.loadVolumes === 'function') {
              // @ts-ignore
              await nv.loadVolumes([{ data: ab, name: mainName }])
              console.log('NiivueViewer: main volume loaded via loadVolumes fallback')
            } else {
              console.error('NiivueViewer: loadVolumes API not available; cannot fallback')
              throw primaryErr
            }
          } catch (fallbackErr) {
            console.error('NiivueViewer: manual fetch fallback failed', fallbackErr)
            throw fallbackErr
          }
        }

        if (overlayAbsolute) {
          const overlaySpec: any = {
            url: overlayAbsolute,
            name: overlayName,
            colormap: 'red',
            opacity: 0.5
          }
            console.log('NiivueViewer: overlay volume spec', overlaySpec)
          try {
            await nv.addVolumesFromUrl([overlaySpec])
            console.log('NiivueViewer: overlay loaded successfully')
          } catch (ovrErr) {
            console.warn('NiivueViewer: overlay load failed', ovrErr)
          }
        }

        setStatus('ready')
        setDetails('Loaded main volume' + (overlayAbsolute ? ' + overlay' : ''))
      } catch (err) {
        console.error('NiivueViewer: error initializing or loading volumes', err)
        setStatus('error')
        setDetails((err as Error).message)
      }
    }

    console.log('NiivueViewer: useEffect triggered, calling init()')
    init()

    return () => {
      try {
        if (nv) {
          console.log('NiivueViewer: cleaning up Niivue instance')
          // Niivue typically has a cleanup method - check documentation
          if ('destroy' in nv && typeof nv.destroy === 'function') {
            nv.destroy()
          } else if ('close' in nv && typeof nv.close === 'function') {
            nv.close()
          }
        }
      } catch (err) {
        console.warn('NiivueViewer: error during cleanup', err)
      }
    }
  }, [url, overlayUrl])

  // Resize handling to keep canvas within container bounds
  useEffect(() => {
    const handle = () => {
      const c = containerRef.current
      const canvas = canvasRef.current
      if (!c || !canvas) return
      // Match canvas size to container inner size
      const rect = c.getBoundingClientRect()
      if (canvas.width !== rect.width || canvas.height !== rect.height) {
        canvas.width = rect.width
        canvas.height = rect.height
        if (nvRef.current) {
          try {
            // @ts-ignore internal draw or update size if available
            if (typeof nvRef.current.drawScene === 'function') nvRef.current.drawScene()
          } catch (e) {
            console.warn('NiivueViewer: drawScene after resize failed', e)
          }
        }
      }
    }
    handle()
    window.addEventListener('resize', handle)
    return () => window.removeEventListener('resize', handle)
  }, [height, fullWidth])

  return (
    <div className="w-full flex flex-col" style={{ maxWidth: fullWidth ? '100%' : '100%', overflow: 'hidden' }}>
      <div
        ref={containerRef}
        className="relative bg-black"
        style={{
          height: height,
          width: '100%',
          overflow: 'hidden',
          border: '1px solid #222',
          borderRadius: 4,
        }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full"
          style={{ display: 'block' }}
        />
        {status !== 'ready' && status !== 'loading-volume' && (
          <div className="absolute top-2 left-2 text-xs text-white bg-black/50 px-2 py-1 rounded">
            {status}
          </div>
        )}
      </div>
    </div>
  )
}
