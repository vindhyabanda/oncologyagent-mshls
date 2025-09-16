// This file provides polyfills and utilities to handle Cornerstone.js issues

// Creates a minimal compatibility layer for Cornerstone when the real library fails
export function createCornerStonePolyfill() {
  const dummyCornerstone = {
    // Core functionality
    enable: () => console.log('Polyfill: cornerstone.enable called'),
    disable: () => console.log('Polyfill: cornerstone.disable called'),
    getDefaultViewportForImage: () => ({ 
      scale: 1, 
      translation: { x: 0, y: 0 }, 
      voi: { windowWidth: 400, windowCenter: 40 },
      rotation: 0,
      hflip: false,
      vflip: false,
      modalityLUT: undefined,
      voiLUT: undefined,
      colormap: undefined,
      invert: false
    }),
    displayImage: () => console.log('Polyfill: cornerstone.displayImage called'),
    getViewport: () => ({ 
      scale: 1, 
      translation: { x: 0, y: 0 }, 
      voi: { windowWidth: 400, windowCenter: 40 },
      rotation: 0 
    }),
    setViewport: () => console.log('Polyfill: cornerstone.setViewport called'),
    updateImage: () => console.log('Polyfill: cornerstone.updateImage called'),
    getImage: () => ({}),
    
    // Image loading
    loadImage: () => Promise.reject(new Error('Cornerstone polyfill cannot load real images')),
    registerUnknownImageLoader: () => console.log('Polyfill: cornerstone.registerUnknownImageLoader called'),
    imageCache: {
      hasImageId: () => false
    },
    
    // Events
    EVENTS: {
      IMAGE_RENDERED: 'cornerstoneimagerendered',
      NEW_IMAGE: 'cornerstonenewimage',
    },
    
    // Utility methods
    pixelToCanvas: () => ({ x: 0, y: 0 }),
    canvasToPixel: () => ({ x: 0, y: 0 }),
    
    // Metadata
    metaData: {
      get: () => undefined,
      add: () => console.log('Polyfill: cornerstone.metaData.add called')
    }
  };

  // Tools compatibility
  const dummyCornerStoneTools = {
    init: () => console.log('Polyfill: cornerstoneTools.init called'),
    addTool: () => console.log('Polyfill: cornerstoneTools.addTool called'),
    setToolActive: () => console.log('Polyfill: cornerstoneTools.setToolActive called'),
    
    // Tool classes
    WwwcTool: class WwwcTool {},
    ZoomTool: class ZoomTool {},
    PanTool: class PanTool {},
    StackScrollTool: class StackScrollTool {},
    
    // Events
    EVENTS: {
      MOUSE_CLICK: 'cornerstonetoolsmouseclick',
      MOUSE_DOWN: 'cornerstonetoolsmousedown',
      MOUSE_UP: 'cornerstonetoolsmouseup',
      MOUSE_DRAG: 'cornerstonetoolsmousedrag'
    }
  };
  
  // WADO Image Loader compatibility
  const dummyCornerStoneWADOImageLoader = {
    external: {
      cornerstone: dummyCornerstone,
      dicomParser: {}
    },
    
    webWorkerManager: {
      initialize: () => console.log('Polyfill: cornerstoneWADOImageLoader.webWorkerManager.initialize called')
    }
  };
  
  return {
    cornerstone: dummyCornerstone,
    cornerstoneTools: dummyCornerStoneTools,
    cornerstoneWADOImageLoader: dummyCornerStoneWADOImageLoader,
    dicomParser: {}
  };
}