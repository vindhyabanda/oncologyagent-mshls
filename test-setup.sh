#!/bin/bash

echo "🧪 Testing OncoAgent Setup"
echo "=========================="

# Test backend
echo "🐍 Testing FastAPI backend..."
cd backend

# Start backend in background
echo "Starting backend server..."
source ../../../.venv/bin/activate 2>/dev/null || echo "Virtual environment not found, using system Python"
/datadrive/repos/hack2025_oncoagent/.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

# Wait for server to start
sleep 3

# Test endpoints
echo "Testing health endpoint..."
HEALTH_RESPONSE=$(curl -s http://localhost:8000/health)
if [[ $HEALTH_RESPONSE == *"healthy"* ]]; then
    echo "✅ Health check passed"
else
    echo "❌ Health check failed"
fi

echo "Testing ask endpoint..."
ASK_RESPONSE=$(curl -s -X POST "http://localhost:8000/ask" -H "Content-Type: application/json" -d '{"question": "Test question"}')
if [[ $ASK_RESPONSE == *"placeholder response"* ]]; then
    echo "✅ Ask endpoint working"
else
    echo "❌ Ask endpoint failed"
fi

# Stop backend
kill $BACKEND_PID 2>/dev/null

cd ..

# Test frontend setup
echo ""
echo "📱 Testing frontend setup..."
if [ -f "frontend/package.json" ]; then
    echo "✅ Frontend package.json exists"
else
    echo "❌ Frontend package.json missing"
fi

if [ -f "frontend/src/App.tsx" ]; then
    echo "✅ Frontend App.tsx exists"
else
    echo "❌ Frontend App.tsx missing"
fi

# Test dev container setup
echo ""
echo "🐳 Testing dev container setup..."
if [ -f ".devcontainer/devcontainer.json" ]; then
    echo "✅ Dev container configuration exists"
else
    echo "❌ Dev container configuration missing"
fi

if [ -f ".devcontainer/docker-compose.yml" ]; then
    echo "✅ Docker Compose configuration exists"
else
    echo "❌ Docker Compose configuration missing"
fi

echo ""
echo "🎉 Test completed! You can now:"
echo "1. Open in VS Code with Dev Containers extension"
echo "2. Or manually start services using the setup.sh script"
echo "3. Visit http://localhost:3000 for frontend"
echo "4. Visit http://localhost:8000/docs for API documentation"
