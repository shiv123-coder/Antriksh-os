FROM python:3.12-slim

WORKDIR /home/user/app

RUN apt-get update && apt-get install -y \
    git \
    git-lfs \
    ffmpeg \
    libsm6 \
    libxext6 \
    cmake \
    rsync \
    libgl1 \
    && rm -rf /var/lib/apt/lists/* \
    && git lfs install

COPY requirements.txt .

RUN pip install --no-cache-dir pip -U && \
    pip install --no-cache-dir -r requirements.txt

# ZeroGPU requires spaces to be installed
RUN pip install --no-cache-dir spaces==0.51.1

COPY . .

# IMPORTANT: ZeroGPU runs as a non-root user
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    PYTHONPATH=/home/user/app

CMD ["python", "run_server.py"]
