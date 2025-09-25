// Server-side only validation utilities (uses Node.js fs module)
// This file should only be imported in API routes and server-side code
import fs from 'fs';
import path from 'path';
import { getDataPath } from './data-validation';

export function validateDataMount(): { valid: boolean; message: string; path: string } {
  const dataPath = getDataPath();
  
  try {
    // Check if the data directory exists
    if (!fs.existsSync(dataPath)) {
      return {
        valid: false,
        message: `Data mount point does not exist: ${dataPath}`,
        path: dataPath
      };
    }

    // Check if it's readable
    const stats = fs.statSync(dataPath);
    if (!stats.isDirectory()) {
      return {
        valid: false,
        message: `Data mount point is not a directory: ${dataPath}`,
        path: dataPath
      };
    }

    // Try to read the directory
    fs.readdirSync(dataPath);
    
    return {
      valid: true,
      message: `Data mount validated successfully: ${dataPath}`,
      path: dataPath
    };
  } catch (error) {
    return {
      valid: false,
      message: `Data mount validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      path: dataPath
    };
  }
}

export function logDataMountStatus(): void {
  const validation = validateDataMount();
  
  if (validation.valid) {
    console.log('✅ NiFTI Data Mount:', validation.message);
  } else {
    console.warn('⚠️  NiFTI Data Mount:', validation.message);
    console.warn('   Expected mount: /home/azureuser/data/hack2025oncoagent/protege/imaging_output -> /app/data/nifti_output');
    console.warn('   Check your docker-compose.yml volume mount configuration');
  }
}

export function getResolvedDataPath(): string {
  const dataPath = getDataPath();
  // Resolve relative paths on the server side
  if (path.isAbsolute(dataPath)) {
    return dataPath;
  }
  return path.join(process.cwd(), dataPath);
}