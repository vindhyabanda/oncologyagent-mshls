/**
 * Service for triggering medimage_parse processing via backend API
 */

export interface ProcessingResponse {
  success: boolean;
  message: string;
  output?: string;
  error?: string;
  details?: string;
}

export interface ProcessingStatus {
  has_processed_data: boolean;
  series_count: number;
  series: string[];
  error?: string;
}

class MedImageProcessingService {
  private baseUrl = process.env.NODE_ENV === 'production' 
    ? '/api/medimage' 
    : 'http://localhost:8000/api/medimage';

  /**
   * Trigger DICOM processing
   */
  async processDicomFiles(): Promise<ProcessingResponse> {
    try {
      console.log('[MedImageService] Starting DICOM processing...');
      console.log('[MedImageService] Using baseUrl:', this.baseUrl);
      
      const response = await fetch(`${this.baseUrl}/process-dicom`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        // Add timeout and better error handling
        signal: AbortSignal.timeout(300000), // 5 minute timeout
      });

      console.log('[MedImageService] Response status:', response.status);
      console.log('[MedImageService] Response ok:', response.ok);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.detail?.message || errorData.message || errorMessage;
        } catch (parseError) {
          console.log('[MedImageService] Could not parse error response as JSON');
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('[MedImageService] Processing completed successfully');
      return result;
    } catch (error) {
      console.error('[MedImageService] Processing failed:', error);
      
      // Provide more specific error messages
      if (error instanceof TypeError && error.message.includes('fetch')) {
        throw new Error('Unable to connect to backend API. Please ensure the backend server is running on port 8000.');
      }
      
      throw error;
    }
  }

  /**
   * Check processing status
   */
  async getProcessingStatus(): Promise<ProcessingStatus> {
    try {
      const response = await fetch(`${this.baseUrl}/processing-status`);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const status = await response.json();
      return status;
    } catch (error) {
      console.error('[MedImageService] Failed to get processing status:', error);
      return {
        has_processed_data: false,
        series_count: 0,
        series: [],
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

export const medImageProcessingService = new MedImageProcessingService();
export default medImageProcessingService;