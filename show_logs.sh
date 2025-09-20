#!/bin/bash
set -ex
docker-compose -f .devcontainer/docker-compose.yml logs -f
