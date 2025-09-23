#!/bin/bash
docker-compose -f .devcontainer/docker-compose.yml build --no-cache backend
docker-compose -f .devcontainer/docker-compose.yml up -d backend
