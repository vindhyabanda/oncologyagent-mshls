// NIfTI File and Overlay Service
// Provides access to NIfTI files and AI-generated overlays

import { logDataMountStatus } from './data-validation';

export interface NiftiSeries {
  id: string;
  seriesId: string;
  patientId: string;
  name: string;
  description: string;
  hasOverlay: boolean;
  overlayPath?: string;
  metricsPath?: string;
  niftiPath: string;
  fileCount: number;
  totalSize: string;
}

export interface NiftiFile {
  id: string;
  name: string;
  path: string;
  relativePath: string;
  size?: string;
  patientId?: string;
  seriesId?: string;
  type: 'nifti';
  hasOverlay?: boolean;
  overlayPath?: string;
  metricsPath?: string;
}

export interface OverlayMetrics {
  patient_id: string;
  series_id: string;
  volume_cm3: number;
  largest_slice_index: number;
  largest_inplane_dimensions_cm: number[];
  voxel_spacing_mm: {
    dx: number;
    dy: number;
    dz: number;
  };
  label_of_interest: number;
  prompt_used: string;
}

export class NiftiFileService {
  private static instance: NiftiFileService;
  private niftiFiles: NiftiFile[] = [];
  private niftiSeries: NiftiSeries[] = [];
  private initialized = false;

  static getInstance(): NiftiFileService {
    if (!NiftiFileService.instance) {
      NiftiFileService.instance = new NiftiFileService();
    }
    return NiftiFileService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    // Log data mount status for debugging
    if (typeof window === 'undefined') {
      // Only log on server-side to avoid console spam in browser
      logDataMountStatus();
    }

    // Check for available NIfTI series for known patients
    await this.scanForNiftiSeries();
    this.initialized = true;
  }

  private async scanForNiftiSeries(): Promise<void> {
    // Check for available NIfTI series for known patients
    const knownPatients = ['PAT40121', 'PAT41377'];
    
    for (const patientId of knownPatients) {
      // Get series for this patient
      const seriesIds = await this.getSeriesForPatient(patientId);
      
      for (const seriesId of seriesIds) {
        const niftiPath = `/api/nifti/${patientId}/series_${seriesId}`;
        const overlayPath = `/api/nifti/${patientId}/series_${seriesId}/overlay`;
        const metricsPath = `/api/nifti/${patientId}/series_${seriesId}/metrics`;
        
        // Check if files exist
        const hasNifti = await this.fileExists(niftiPath);
        const hasOverlay = await this.fileExists(overlayPath);
        
        if (hasNifti) {
          // Create series entry
          const seriesName = this.getSeriesDisplayName(seriesId);
          this.niftiSeries.push({
            id: `series_${patientId}_${seriesId}`,
            seriesId,
            patientId,
            name: `Series ${seriesId}`,
            description: seriesName,
            hasOverlay,
            overlayPath: hasOverlay ? overlayPath : undefined,
            metricsPath: hasOverlay ? metricsPath : undefined,
            niftiPath,
            fileCount: 1, // One NIfTI file per series
            totalSize: this.estimateSeriesSize(seriesId)
          });

          // Also maintain individual file entries for backward compatibility
          this.niftiFiles.push({
            id: `nifti_${patientId}_${seriesId}`,
            name: `${patientId}_series_${seriesId}.nii.gz`,
            path: niftiPath,
            relativePath: `${patientId}/series_${seriesId}/${patientId}_series_${seriesId}.nii.gz`,
            patientId,
            seriesId,
            type: 'nifti',
            hasOverlay,
            overlayPath: hasOverlay ? overlayPath : undefined,
            metricsPath: hasOverlay ? metricsPath : undefined,
            size: this.estimateSeriesSize(seriesId)
          });
        }
      }
    }
    
    console.log(`NIfTI File Service: Found ${this.niftiSeries.length} series and ${this.niftiFiles.length} files`, this.niftiSeries);
  }

  private getSeriesDisplayName(seriesId: string): string {
    // Map series IDs to descriptive names based on common patterns
    const seriesNames: Record<string, string> = {
      '2': 'Axial Body CT (50mm)',
      '3': 'Axial Lung CT (50mm)', 
      '4': 'Volumetric Body CT (10mm)',
      '5': 'Coronal Body CT (5000mm)',
      '6': 'Sagittal Body CT (5000mm)',
      '7': 'Volumetric Lung CT (10mm)',
      '8': 'Axial Lung MIP (10000mm)',
      '1': 'Primary Series'
    };
    
    return seriesNames[seriesId] || `CT Series ${seriesId}`;
  }

  private estimateSeriesSize(seriesId: string): string {
    // Estimate file sizes based on typical series types
    const sizeMap: Record<string, string> = {
      '2': '~10 MB',
      '3': '~12 MB',
      '4': '~65 MB',
      '5': '~10 MB',
      '6': '~11 MB',
      '7': '~82 MB',
      '8': '~59 MB'
    };
    
    return sizeMap[seriesId] || '~25-50 MB';
  }

  private async getSeriesForPatient(patientId: string): Promise<string[]> {
    // Return known series for each patient based on actual generated files
    const seriesMap: Record<string, string[]> = {
      'PAT40121': ['1', '4', '5'],
      'PAT41377': ['2', '3', '4', '5', '6', '7', '8']  // Updated based on actual files
    };
    
    return seriesMap[patientId] || [];
  }

  private async fileExists(path: string): Promise<boolean> {
    try {
      const response = await fetch(path, { method: 'HEAD' });
      if (response.status === 503) {
        console.warn('NIfTI File Service: Data mount not available, retrying...');
        // Retry once after a short delay for data mount issues
        await new Promise(resolve => setTimeout(resolve, 1000));
        const retryResponse = await fetch(path, { method: 'HEAD' });
        return retryResponse.ok;
      }
      return response.ok;
    } catch (error) {
      console.warn(`NIfTI File Service: Error checking file existence for ${path}:`, error);
      return false;
    }
  }

  async getAllFiles(): Promise<NiftiFile[]> {
    await this.initialize();
    return [...this.niftiFiles];
  }

  async getAllSeries(): Promise<NiftiSeries[]> {
    await this.initialize();
    return [...this.niftiSeries];
  }

  async getSeriesByPatient(patientId: string): Promise<NiftiSeries[]> {
    await this.initialize();
    return this.niftiSeries.filter(series => series.patientId === patientId);
  }

  async getFilesByPatient(patientId: string): Promise<NiftiFile[]> {
    await this.initialize();
    return this.niftiFiles.filter(file => file.patientId === patientId);
  }

  async getFilesBySeries(patientId: string, seriesId: string): Promise<NiftiFile | null> {
    await this.initialize();
    return this.niftiFiles.find(file => 
      file.patientId === patientId && file.seriesId === seriesId
    ) || null;
  }

  async getOverlayMetrics(niftiFile: NiftiFile): Promise<OverlayMetrics | null> {
    if (!niftiFile.metricsPath) return null;
    
    try {
      const response = await fetch(niftiFile.metricsPath);
      if (!response.ok) return null;
      
      const metrics = await response.json();
      return metrics;
    } catch (error) {
      console.error('Error loading overlay metrics:', error);
      return null;
    }
  }

  // Helper method to create a valid imageId for NIfTI files
  createImageId(file: NiftiFile): string {
    return `nifti:${file.path}`;
  }

  // Get available patients with NIfTI files
  async getPatients(): Promise<string[]> {
    await this.initialize();
    const patients = new Set<string>();
    this.niftiFiles.forEach(file => {
      if (file.patientId) {
        patients.add(file.patientId);
      }
    });
    return Array.from(patients);
  }
}

// Export a singleton instance
export const niftiFileService = NiftiFileService.getInstance();