FROM node:24-slim

ENV NODE_ENV=production

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd -g 10001 appuser && \
    useradd -u 10001 -g appuser -m -s /bin/bash appuser

WORKDIR /app

COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/
COPY auth-service/package.json ./auth-service/
COPY api-gateway/package.json ./api-gateway/
COPY paper-service/package.json ./paper-service/
COPY embedding-search-service/package.json ./embedding-search-service/
COPY rag-research-service/package.json ./rag-research-service/

RUN npm install --omit=dev

COPY . .

RUN mkdir -p /app/data/uploads && chown -R appuser:appuser /app

USER appuser
