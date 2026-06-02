#!/usr/bin/env bash
set -euo pipefail

cp -n .env.example .env || true
docker compose --profile build-base build backend-base
docker compose up -d --build
