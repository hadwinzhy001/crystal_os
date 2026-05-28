ARG BACKEND_BASE_IMAGE=crystal-os-codex-base:codex-0.134.0
FROM ${BACKEND_BASE_IMAGE}

WORKDIR /app

COPY requirements.txt ./requirements.txt

RUN pip install --no-cache-dir --retries 5 -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
