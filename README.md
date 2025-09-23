# OncoAgent - AI-Powered Oncology Assistant

A React TypeScript frontend with FastAPI Python backend for an AI-powered oncology assistant.

## Quick Start with Dev Containers

This project is configured to run in VS Code dev containers with Docker Compose for easy development.

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/)
- [VS Code](https://code.visualstudio.com/)
- [Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)

### Getting Started

1. **Open in VS Code:**
   ```bash
   code .
   ```

2. **Open in Dev Container:**
   - Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac)
   - Type "Dev Containers: Reopen in Container"
   - Select the option and wait for the container to build

3. **Start the services:**
   
   In the VS Code terminal, start both services:
   ```bash
   # Start backend (in one terminal)
   cd backend
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload

   # Start frontend (in another terminal)
   cd frontend
   npm start
   ```

4. **Access the application:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Documentation: http://localhost:8000/docs

## Project Structure

```
hack2025_oncoagent/
├── .devcontainer/              # Dev container configuration
│   ├── devcontainer.json       # Main dev container config
│   ├── docker-compose.yml      # Multi-service setup
│   ├── Dockerfile              # Dev container image
│   └── post-create.sh          # Setup script
├── backend/                    # FastAPI Python backend
│   ├── main.py                 # Main API application
│   ├── requirements.txt        # Python dependencies
│   └── Dockerfile.dev          # Backend dev Dockerfile
├── frontend/                   # React TypeScript frontend
│   ├── public/                 # Static assets
│   ├── src/                    # Source code
│   │   ├── App.tsx             # Main React component
│   │   ├── App.css             # Styling
│   │   ├── index.tsx           # React entry point
│   │   └── index.css           # Global styles
│   ├── package.json            # Node.js dependencies
│   ├── tsconfig.json           # TypeScript configuration
│   └── Dockerfile.dev          # Frontend dev Dockerfile
└── README.md                   # This file
```

## Development Workflow

### Backend Development

The FastAPI backend is located in the `backend/` directory:

- **Main file:** `main.py` - Contains the FastAPI application
- **Dependencies:** Listed in `requirements.txt`
- **Development server:** Runs on port 8000 with auto-reload
- **API Documentation:** Available at http://localhost:8000/docs

### Frontend Development

The React TypeScript frontend is located in the `frontend/` directory:

- **Main component:** `App.tsx` - Contains the chat interface
- **Styling:** `App.css` and `index.css`
- **Development server:** Runs on port 3000 with hot reload
- **Proxy setup:** Configured to proxy API calls to backend

### API Endpoints

Current backend endpoints:

- `GET /` - Health check
- `GET /health` - Detailed health status
- `POST /ask` - Submit questions (returns fixed response for now)

## Current Features

### Frontend
- Clean, responsive chat interface
- Text area for question input
- Submit and clear buttons
- Loading states and error handling
- Response display with timestamps

### Backend
- CORS-enabled FastAPI application
- Pydantic models for request/response validation
- Health check endpoints
- Fixed response for demonstration (ready for LLM integration)

## Next Steps

This is a foundation ready for:

1. **LLM Integration:** Replace the fixed response in `/ask` endpoint with actual LLM calls
2. **Azure Deployment:** 
   - Frontend → Azure Static Web Apps
   - Backend → Azure Container Apps
3. **Enhanced Features:**
   - Chat history
   - User authentication
   - Advanced oncology-specific features
   - File upload capabilities

## Docker Architecture & Named Volumes

### Important: Frontend Node Modules Volume

The dev container setup uses a **named volume** for frontend dependencies:

```yaml
volumes:
  - ../frontend:/app                          # Bind-mount source code
  - frontend_node_modules:/app/node_modules   # Named volume for dependencies
```

**This is intentional and solves npm permission issues.**

### Why Named Volumes Matter

Without the named volume, you would encounter permission errors:
```bash
npm ERR! code EACCES
npm ERR! Error: EACCES: permission denied, mkdir '/workspaces/hack2025_oncoagent/frontend/node_modules/@types'
```

### Benefits of This Architecture

- ✅ **No Permission Issues**: Dependencies managed entirely within Docker
- ✅ **Better Performance**: Avoids syncing thousands of small files
- ✅ **Source Code Sync**: Your code changes are still instantly reflected
- ✅ **Cross-Platform**: Works consistently on Windows, macOS, and Linux

### When Dependencies Change

If you update the frontend framework or dependencies and see "command not found" errors:

```bash
# DON'T remove the named volume from docker-compose.yml
# DO rebuild with fresh dependencies:
docker-compose -f .devcontainer/docker-compose.yml down
docker volume rm devcontainer_frontend_node_modules
docker-compose -f .devcontainer/docker-compose.yml up --build -d
```

## Troubleshooting

### Common Issues

1. **Port conflicts:** Make sure ports 3000 and 8000 are available
2. **Container build fails:** Try rebuilding with `Dev Containers: Rebuild Container`
3. **Dependencies not installed:** Check that the post-create script ran successfully

### Manual Setup (without dev containers)

If you prefer to run without dev containers:

```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload

# Frontend (in another terminal)
cd frontend
npm install
npm start
```

## Contributing

1. Create a feature branch
2. Make your changes
3. Test in the dev container environment
4. Submit a pull request
