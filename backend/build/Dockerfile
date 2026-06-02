# syntax=docker/dockerfile:1.7

ARG BACKEND_BASE_IMAGE=crystal-os-codex-base:codex-0.136.0
FROM ${BACKEND_BASE_IMAGE} AS runtime

WORKDIR /app

COPY requirements.txt ./requirements.txt

RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --retries 5 -r requirements.txt

EXPOSE 8000

FROM runtime AS dev

COPY requirements-dev.txt ./requirements-dev.txt

RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --retries 5 -r requirements-dev.txt

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "/app/app", "--reload-dir", "/app/core", "--reload-dir", "/app/database", "--reload-dir", "/app/platform_services"]

FROM runtime AS prod

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
