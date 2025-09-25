# OncoAgent - AI-Powered Oncology Assistant

A Next.js TypeScript frontend with FastAPI Python backend for AI-powered oncology analysis, featuring DICOM/NIfTI medical image processing and AI-driven tumor segmentation.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/)
- [VS Code](https://code.visualstudio.com/) with [Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
- **Data Mount**: Ensure `hack2025oncoagent/protege` blob is mounted at `/home/azureuser/data` on your local host

## Quick Start

1. **Open in Dev Container:**
   ```bash
   code .
   # Press Ctrl+Shift+P → "Dev Containers: Reopen in Container"
   ```

2. **Setup Data (First Time Only):**
   ```bash
   # Format textual patient data
   python scripts/setup_patient_table.py
   
   # Setup segmentation data
   python medimage_parse/medimage_parser_ux.py
   ```

3. **Start Services:**
   ```bash
   ./start.sh
   ```

4. **Access the Application:**
   - 🌐 **Frontend**: http://localhost:3000
   - 🔌 **Backend**: http://localhost:8000  
   - 📚 **API Docs**: http://localhost:8000/docs

## Management Scripts

- **`./start.sh`** - Start all services with Docker Compose
- **`./stop.sh`** - Stop all services
- **`./rebuild_frontend.sh`** - Rebuild frontend container only
- **`./rebuild_backend.sh`** - Rebuild backend container only
- **`./setup.sh`** - Full development environment setup

## Major Components

### Frontend (Next.js + TypeScript)
- **Medical Image Viewer**: DICOM/NIfTI visualization with Cornerstone.js and NiiVue
- **AI Chat Interface**: Conversational oncology assistant
- **Patient Workspace**: Staging and diagnostic tools
- **Evidence Panel**: Clinical data extraction and display

### Backend (FastAPI + Python)
- **Chat Service**: LLM-powered oncology analysis 
- **Medical Image Processing**: DICOM/NIfTI handling and AI segmentation
- **Patient Data Management**: Clinical staging and pathological data

### Data Processing
- **Text Processing**: Clinical note analysis and staging extraction
- **Image Processing**: AI-powered tumor segmentation via BioMed Parse API
- **Data Structure**: Standardized patient, staging, and imaging data formats

## Data Requirements

The dev container expects medical imaging data to be mounted from the host:
```yaml
# In .devcontainer/docker-compose.yml
volumes:
  - /home/azureuser/data/hack2025oncoagent/protege/imaging_output:/app/data/nifti_output:ro
```

Ensure the `hack2025oncoagent/protege` blob is available at `/home/azureuser/data` on your local system.

## Troubleshooting

### Common Issues
- **Port conflicts**: Ensure ports 3000 and 8000 are available
- **Data mount missing**: Verify `/home/azureuser/data/hack2025oncoagent/protege` exists on host
- **Container build fails**: Try `./stop.sh && ./start.sh` or rebuild individual containers

### Manual Development Setup (Alternative)
If not using dev containers:
```bash
# Setup virtual environment and install dependencies
./setup.sh

# Start backend
source .venv/bin/activate
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

# Start frontend (new terminal)
cd frontend && npm start
```

### Logs and Debugging
- **View all logs**: `docker-compose -f .devcontainer/docker-compose.yml logs -f`
- **View specific service**: `docker-compose -f .devcontainer/docker-compose.yml logs -f backend`
- **Check service status**: `docker ps`
