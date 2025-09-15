#!/bin/bash

echo "Setting up OncoAgent development environment..."

# Install backend dependencies
if [ -d "backend" ]; then
    echo "Installing Python dependencies..."
    cd backend
    pip install -r requirements.txt
    cd ..
fi

# Install frontend dependencies
if [ -d "frontend" ]; then
    echo "Installing Node.js dependencies..."
    cd frontend
    # Check if node_modules exists in the volume, if not install
    if [ ! -d "node_modules" ] || [ -z "$(ls -A node_modules 2>/dev/null)" ]; then
        echo "Installing npm dependencies..."
        npm install
    else
        echo "Dependencies already installed, skipping..."
    fi
    cd ..
fi

echo "Setup complete!"
