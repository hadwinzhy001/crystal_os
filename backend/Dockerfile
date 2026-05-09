FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .

ENV PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
ENV PIP_DEFAULT_TIMEOUT=120

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir --retries 5 -r requirements.txt

COPY app ./app

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
