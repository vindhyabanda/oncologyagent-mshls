// DICOM File Service
// Provides access to DICOM files in the frontend/DICOM files directory

export interface DicomFile {
  id: string;
  name: string;
  path: string;
  relativePath: string;
  size?: string;
  patientId?: string;
  studyId?: string;
  seriesId?: string;
  modality?: string;
}

export interface DicomSeries {
  seriesId: string;
  modality: string;
  files: DicomFile[];
  description?: string;
}

export interface DicomStudy {
  studyId: string;
  patientId: string;
  series: DicomSeries[];
  studyDate?: string;
  description?: string;
}

export class DicomFileService {
  private static instance: DicomFileService;
  private dicomFiles: DicomFile[] = [];
  private initialized = false;

  static getInstance(): DicomFileService {
    if (!DicomFileService.instance) {
      DicomFileService.instance = new DicomFileService();
    }
    return DicomFileService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    // For now, we'll hardcode the known DICOM files
    // In a real application, you'd scan the directory or get this from an API
    this.dicomFiles = [
      {
        id: "dcm_001",
        name: "PAT40121-CT-1-1.dcm",
        path: "/api/dicom/pat40121/CT/1/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-1-1.dcm",
        relativePath: "pat40121/CT/1/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-1-1.dcm",
        patientId: "PAT40121",
        studyId: "1.2.840.114350.2.662.2.798268.2.39471021.1",
        seriesId: "1",
        modality: "CT",
        size: "3.5 MB"
      },
      {
        id: "dcm_002",
        name: "PAT40121-CT-1-2.dcm",
        path: "/api/dicom/pat40121/CT/1/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-1-2.dcm",
        relativePath: "pat40121/CT/1/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-1-2.dcm",
        patientId: "PAT40121",
        studyId: "1.2.840.114350.2.662.2.798268.2.39471021.1",
        seriesId: "1",
        modality: "CT",
        size: "3.7 MB"
      },
      {
        id: "dcm_003",
        name: "PAT40121-CT-4-1.dcm",
        path: "/api/dicom/pat40121/CT/4/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-4-1.dcm",
        relativePath: "pat40121/CT/4/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-4-1.dcm",
        patientId: "PAT40121",
        studyId: "1.2.840.114350.2.662.2.798268.2.39471021.1",
        seriesId: "4",
        modality: "CT",
        size: "3.2 MB"
      },
      {
        id: "dcm_004",
        name: "PAT40121-CT-5-1.dcm",
        path: "/api/dicom/pat40121/CT/5/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-5-1.dcm",
        relativePath: "pat40121/CT/5/PAT40121-1.2.840.114350.2.662.2.798268.2.39471021.1-CT-5-1.dcm",
        patientId: "PAT40121",
        studyId: "1.2.840.114350.2.662.2.798268.2.39471021.1",
        seriesId: "5",
        modality: "CT",
        size: "3.4 MB"
      },
      // PAT41377 - Michael Thompson - CT Chest for lung cancer
      {
        id: "dcm_005",
        name: "PAT41377-CT-1-1.dcm",
        path: "/api/dicom/pat41377/CT/1/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-1-1.dcm",
        relativePath: "pat41377/CT/1/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-1-1.dcm",
        patientId: "PAT41377",
        studyId: "1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518",
        seriesId: "1",
        modality: "CT",
        size: "2.8 MB"
      },
      {
        id: "dcm_006",
        name: "PAT41377-CT-1-2.dcm",
        path: "/api/dicom/pat41377/CT/1/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-1-2.dcm",
        relativePath: "pat41377/CT/1/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-1-2.dcm",
        patientId: "PAT41377",
        studyId: "1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518",
        seriesId: "1",
        modality: "CT",
        size: "3.1 MB"
      },
      {
        id: "dcm_007",
        name: "PAT41377-CT-2-1.dcm",
        path: "/api/dicom/pat41377/CT/2/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-2-1.dcm",
        relativePath: "pat41377/CT/2/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-2-1.dcm",
        patientId: "PAT41377",
        studyId: "1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518",
        seriesId: "2",
        modality: "CT",
        size: "2.9 MB"
      },
      {
        id: "dcm_008",
        name: "PAT41377-CT-3-1.dcm",
        path: "/api/dicom/pat41377/CT/3/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-3-1.dcm",
        relativePath: "pat41377/CT/3/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-3-1.dcm",
        patientId: "PAT41377",
        studyId: "1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518",
        seriesId: "3",
        modality: "CT",
        size: "3.2 MB"
      },
      {
        id: "dcm_009",
        name: "PAT41377-CT-4-1.dcm",
        path: "/api/dicom/pat41377/CT/4/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-4-1.dcm",
        relativePath: "pat41377/CT/4/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-4-1.dcm",
        patientId: "PAT41377",
        studyId: "1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518",
        seriesId: "4",
        modality: "CT",
        size: "3.0 MB"
      },
      {
        id: "dcm_010",
        name: "PAT41377-CT-5-1.dcm",
        path: "/api/dicom/pat41377/CT/5/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-5-1.dcm",
        relativePath: "pat41377/CT/5/PAT41377-1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518-CT-5-1.dcm",
        patientId: "PAT41377",
        studyId: "1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518",
        seriesId: "5",
        modality: "CT",
        size: "2.7 MB"
      }
    ];

    this.initialized = true;
  }

  async getAllFiles(): Promise<DicomFile[]> {
    await this.initialize();
    return [...this.dicomFiles];
  }

  async getFilesByPatient(patientId: string): Promise<DicomFile[]> {
    await this.initialize();
    return this.dicomFiles.filter(file => file.patientId === patientId);
  }

  async getFilesByStudy(studyId: string): Promise<DicomFile[]> {
    await this.initialize();
    return this.dicomFiles.filter(file => file.studyId === studyId);
  }

  async getFilesBySeries(seriesId: string): Promise<DicomFile[]> {
    await this.initialize();
    return this.dicomFiles.filter(file => file.seriesId === seriesId);
  }

  async getStudiesByPatient(patientId: string): Promise<DicomStudy[]> {
    await this.initialize();
    const patientFiles = await this.getFilesByPatient(patientId);
    
    const studiesMap = new Map<string, DicomStudy>();
    
    for (const file of patientFiles) {
      if (!file.studyId) continue;
      
      if (!studiesMap.has(file.studyId)) {
        studiesMap.set(file.studyId, {
          studyId: file.studyId,
          patientId: file.patientId || patientId,
          series: []
        });
      }
      
      const study = studiesMap.get(file.studyId)!;
      let series = study.series.find(s => s.seriesId === file.seriesId);
      
      if (!series && file.seriesId) {
        series = {
          seriesId: file.seriesId,
          modality: file.modality || 'UN',
          files: []
        };
        study.series.push(series);
      }
      
      if (series) {
        series.files.push(file);
      }
    }
    
    return Array.from(studiesMap.values());
  }

  async getFile(fileId: string): Promise<DicomFile | null> {
    await this.initialize();
    return this.dicomFiles.find(file => file.id === fileId) || null;
  }

  async getFileByPath(path: string): Promise<DicomFile | null> {
    await this.initialize();
    return this.dicomFiles.find(file => file.path === path || file.relativePath === path) || null;
  }

  // Helper method to create a valid imageId for Cornerstone
  createImageId(file: DicomFile): string {
    // Use the file path as the imageId, but ensure it's properly formatted for local files
    return `wadouri:${file.path}`;
  }

  // Get available patients
  async getPatients(): Promise<string[]> {
    await this.initialize();
    const patients = new Set<string>();
    this.dicomFiles.forEach(file => {
      if (file.patientId) {
        patients.add(file.patientId);
      }
    });
    return Array.from(patients);
  }
}

// Export a singleton instance
export const dicomFileService = DicomFileService.getInstance();