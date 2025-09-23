// Niivue dynamic loader utility
let niivueModule: any = null;

export async function loadNiivue(): Promise<any> {
  if (niivueModule) {
    return niivueModule;
  }

  if (typeof window === 'undefined') {
    throw new Error('Niivue can only be loaded on the client side');
  }

  try {
    console.log('Loading niivue...');
    
    // Use script tag loading as the primary method
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/niivue.min.js';
      script.onload = () => {
        // @ts-ignore
        if (window.Niivue) {
          // @ts-ignore
          niivueModule = { Niivue: window.Niivue };
          console.log('Niivue loaded successfully via script tag');
          resolve(niivueModule);
        } else {
          reject(new Error('Niivue not found on window object'));
        }
      };
      script.onerror = () => {
        reject(new Error('Failed to load Niivue script'));
      };
      document.head.appendChild(script);
    });
  } catch (error) {
    console.error('Failed to load Niivue:', error);
    throw error;
  }
}