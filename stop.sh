#!/bin/bash
set -ex
docker-compose -f .devcontainer/docker-compose.yml down
echo "✅ Services stopped"
