FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .

ARG CODEX_BUILD_PROXY_URL=
ARG CODEX_CLI_VERSION=0.130.0
ARG CODEX_SDK_REF=refs/heads/main

ENV PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
ENV PIP_DEFAULT_TIMEOUT=120
ENV CODEX_BIN=/usr/local/bin/codex
ENV NPM_CONFIG_REGISTRY=https://registry.npmmirror.com

RUN sed -i \
      -e 's|http://deb.debian.org/debian|https://mirrors.tuna.tsinghua.edu.cn/debian|g' \
      -e 's|http://deb.debian.org/debian-security|https://mirrors.tuna.tsinghua.edu.cn/debian-security|g' \
      /etc/apt/sources.list.d/debian.sources \
    && apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates nodejs npm \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir --retries 5 -r requirements.txt

RUN npm config set registry "$NPM_CONFIG_REGISTRY" \
    && npm install -g "@openai/codex@${CODEX_CLI_VERSION}"

RUN if [ -n "$CODEX_BUILD_PROXY_URL" ]; then \
      export ALL_PROXY="$CODEX_BUILD_PROXY_URL" \
             HTTPS_PROXY="$CODEX_BUILD_PROXY_URL" \
             HTTP_PROXY="$CODEX_BUILD_PROXY_URL" \
             all_proxy="$CODEX_BUILD_PROXY_URL" \
             https_proxy="$CODEX_BUILD_PROXY_URL" \
             http_proxy="$CODEX_BUILD_PROXY_URL"; \
    fi \
    && pip install --no-cache-dir --no-deps "openai-codex @ https://github.com/openai/codex/archive/${CODEX_SDK_REF}.tar.gz#subdirectory=sdk/python"

COPY . .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
