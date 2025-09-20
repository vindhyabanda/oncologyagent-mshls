#!/bin/bash

echo "🚀 Starting OncoAgent Development Environment"
echo "=============================================="

# Check if we're in the right directory
if [ ! -f "README.md" ] || [ ! -d "backend" ] || [ ! -d "frontend" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

echo "📦 Installing dependencies..."

# Install backend dependencies
echo "🐍 Installing Python dependencies..."
if [ ! -d ".venv" ]; then
    python3.12 -m venv .venv 2>/dev/null || python3 -m venv .venv
fi
source .venv/bin/activate
pip install -r backend/requirements.txt

# Install frontend dependencies
echo "📱 Installing Node.js dependencies..."
cd frontend
# Clean up any permission issues from previous installs
if [ -d "node_modules" ]; then
    echo "  Cleaning existing node_modules..."
    sudo rm -rf node_modules package-lock.json .next 2>/dev/null || true
fi
# Fix ownership of node_modules and .next directories if they exist and are owned by root
if [ -d "node_modules" ] && [ "$(stat -c %U node_modules 2>/dev/null)" = "root" ]; then
    echo "  Fixing node_modules ownership..."
    sudo chown -R codespace:codespace node_modules
fi
if [ -d ".next" ] && [ "$(stat -c %U .next 2>/dev/null)" = "root" ]; then
    echo "  Fixing .next ownership..."
    sudo chown -R codespace:codespace .next
fi
npm install
# Copy niivue to public directory for script loading
if [ -f "node_modules/@niivue/niivue/dist/index.min.js" ]; then
    echo "  Copying niivue to public directory..."
    cp node_modules/@niivue/niivue/dist/index.min.js public/niivue.min.js
fi
cd ..

echo "✅ Dependencies installed successfully!"

# Check if we're in a dev container and rebuild Docker services if needed
if [ -f "/.dockerenv" ] || [ -n "$DEVCONTAINER" ] || [ -d "/.devcontainer" ]; then
    echo ""
    echo "🐳 Rebuilding Docker containers to ensure latest dependencies..."
    cd .devcontainer
    
    # Stop and rebuild backend container to ensure semantic-kernel is installed
    echo "  Stopping backend container..."
    docker-compose stop backend 2>/dev/null || true
    
    echo "  Rebuilding backend container with latest dependencies..."
    docker-compose build --no-cache backend
    
    echo "  Starting backend container..."
    docker-compose up -d backend
    
    echo "  Verifying semantic-kernel installation in backend..."
    sleep 5  # Give container time to start
    if docker exec devcontainer-backend-1 python -c "import semantic_kernel; print('✅ semantic-kernel version:', semantic_kernel.__version__)" 2>/dev/null; then
        echo "  ✅ Backend container successfully updated with semantic-kernel"
        
        # Test the backend is working with environment variables
        echo "  Testing backend API..."
        if curl -s http://localhost:8000/health | grep -q "healthy"; then
            echo "  ✅ Backend API is healthy and responding"
        else
            echo "  ⚠️  Warning: Backend API may not be fully ready yet"
        fi
    else
        echo "  ⚠️  Warning: Could not verify semantic-kernel in backend container"
        echo "     This may be normal if the container is still starting"
    fi
    
    cd ..
fi

echo ""
echo "🔧 To start the development servers:"
echo ""
echo "Backend (Terminal 1):"
echo "  source .venv/bin/activate"
echo "  uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"
echo ""
echo "Frontend (Terminal 2):"
echo "  cd frontend"
echo "  npm start"
echo ""
echo "Then visit:"
echo "  Frontend: http://localhost:3000"
echo "  Backend API: http://localhost:8000"
echo "  API Docs: http://localhost:8000/docs"
echo ""
echo "Or use the dev container setup as described in README.md"
