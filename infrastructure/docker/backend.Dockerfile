FROM python:3.13-slim

# Prevent Python from writing .pyc files and buffer stdout so Docker logs appear instantly
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install system libraries required by GeoDjango (GDAL, GEOS, PROJ)
RUN apt-get update && apt-get install -y --no-install-recommends \
    binutils \
    gdal-bin \
    libgdal-dev \
    libgeos-dev \
    libproj-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies first so Docker caches this layer between code edits
COPY backend/requirements /tmp/requirements
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r /tmp/requirements/dev.txt

# Copy backend source (during local dev, docker-compose bind-mounts ./backend over /app)
COPY backend /app

EXPOSE 8000