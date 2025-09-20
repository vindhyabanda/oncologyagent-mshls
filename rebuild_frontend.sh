#!/bin/bash
docker-compose -f .devcontainer/docker-compose.yml build --no-cache frontend
docker-compose -f .devcontainer/docker-compose.yml up -d frontend
