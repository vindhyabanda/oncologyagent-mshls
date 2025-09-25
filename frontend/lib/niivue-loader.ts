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
    
    // Use script tag loading for UMD module
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/niivue.min.js'; // Use the standardized filename
      script.onload = () => {
        // Check for various global exports that Niivue might use
        // @ts-ignore
        if (window.Niivue) {
          // @ts-ignore
          niivueModule = { Niivue: window.Niivue };
          console.log('Niivue loaded successfully via window.Niivue');
          resolve(niivueModule);
        // @ts-ignore  
        } else if (window.niivue && window.niivue.Niivue) {
          // @ts-ignore
          niivueModule = { Niivue: window.niivue.Niivue };
          console.log('Niivue loaded successfully via window.niivue.Niivue');
          resolve(niivueModule);
        // @ts-ignore
        } else if (typeof Niivue !== 'undefined') {
          // @ts-ignore
          niivueModule = { Niivue: Niivue };
          console.log('Niivue loaded successfully via global Niivue');
          resolve(niivueModule);
        } else {
          console.error('Niivue library loaded but Niivue constructor not found on window object');
          console.error('Available globals:', Object.keys(window).filter(key => key.toLowerCase().includes('niivue')));
          reject(new Error('Niivue not found on window object'));
        }
      };
      script.onerror = (error) => {
        console.error('Failed to load Niivue script:', error);
        reject(new Error('Failed to load Niivue script'));
      };
      document.head.appendChild(script);
    });
  } catch (error) {
    console.error('Failed to load Niivue:', error);
    throw error;
  }
}