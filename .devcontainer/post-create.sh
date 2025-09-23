#!/bin/bash

echo "🚀 Setting up OncoAgent development environment..."
echo "================================================="

# Create and activate virtual environment for Python dependencies
echo "🐍 Setting up Python virtual environment..."
if [ ! -d ".venv" ]; then
    python3.12 -m venv .venv 2>/dev/null || python3 -m venv .venv
fi
source .venv/bin/activate

# Install backend dependencies
if [ -d "backend" ]; then
    echo "🐍 Installing Python dependencies..."
    pip install -r backend/requirements.txt
    
    # Set up Jupyter kernel for the virtual environment
    echo "📓 Setting up Jupyter kernel..."
    python -m ipykernel install --user --name=oncoagent --display-name="OncoAgent Python"
    
    echo "✅ Python dependencies and Jupyter kernel installed"
fi

# Install frontend dependencies
if [ -d "frontend" ]; then
    echo "📱 Installing Node.js dependencies..."
    cd frontend
    
    # Fix ownership if needed (for Docker volume mounts)
    if [ -d "node_modules" ] && [ "$(stat -c %U node_modules 2>/dev/null)" = "root" ]; then
        echo "  Fixing node_modules ownership..."
        sudo chown -R codespace:codespace node_modules
    fi
    if [ -d ".next" ] && [ "$(stat -c %U .next 2>/dev/null)" = "root" ]; then
        echo "  Fixing .next ownership..."
        sudo chown -R codespace:codespace .next
    fi
    
    # Install dependencies if needed
    if [ ! -d "node_modules" ] || [ -z "$(ls -A node_modules 2>/dev/null)" ]; then
        echo "  Installing npm dependencies..."
        npm install
    else
        echo "  Dependencies already installed"
    fi
    
    # Copy niivue to public directory
    if [ -f "node_modules/@niivue/niivue/dist/index.min.js" ]; then
        echo "  Copying niivue to public directory..."
        cp node_modules/@niivue/niivue/dist/index.min.js public/niivue.min.js
    fi
    
    cd ..
    echo "✅ Frontend dependencies installed"
fi

# Wait for Docker backend to be ready
echo "🐳 Waiting for backend container to be ready..."
sleep 10

# Verify backend is working
if curl -s http://localhost:8000/health | grep -q "healthy"; then
    echo "✅ Backend API is healthy"
else
    echo "⚠️  Warning: Backend may still be starting..."
fi

echo ""
echo "🎉 Development environment setup complete!"
echo ""
echo "🚀 To start development:"
echo "  Frontend: cd frontend && npm run dev"
echo "  Backend: Already running in Docker container"
echo "  Jupyter: Available with 'OncoAgent Python' kernel"
echo ""
echo "🌐 Access points:"
echo "  Frontend: http://localhost:3000"
echo "  Backend API: http://localhost:8000"
echo "  API Docs: http://localhost:8000/docs"
