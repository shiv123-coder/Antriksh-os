FROM python:3.11-slim

WORKDIR /app

COPY requirements-prod.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements-prod.txt

COPY app ./app
COPY models ./models
COPY local_api.py .
COPY weights/aether_sar.onnx ./weights/aether_sar.onnx

ENV HOST=0.0.0.0 PORT=8000
EXPOSE 8000

CMD ["sh", "-c", "uvicorn local_api:app --host 0.0.0.0 --port ${PORT:-8000}"]
