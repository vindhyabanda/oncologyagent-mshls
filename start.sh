#!/bin/bash

echo "🚀 Starting OncoAgent Services"
echo "==============================="

# Check if we're in the right directory
if [ ! -f "README.md" ] || [ ! -d ".devcontainer" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

echo "🐳 Starting services with Docker Compose..."
docker-compose -f .devcontainer/docker-compose.yml up -d

echo ""
echo "⏳ Waiting for services to start..."
sleep 5

echo ""
echo "🔍 Checking service status..."
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

echo ""
echo "✅ Services started! Access your app at:"
echo "  🌐 Frontend:  http://localhost:3000"
echo "  🔌 Backend:   http://localhost:8000"
echo "  📚 API Docs:  http://localhost:8000/docs"
echo ""
echo "💡 To stop services: docker-compose -f .devcontainer/docker-compose.yml down"
echo "💡 To view logs: docker-compose -f .devcontainer/docker-compose.yml logs -f"