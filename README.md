# AI Research Paper Assistant (Node.js Microservices + React JS)

A modular, evidence-grounded scholarly research intelligence platform built with **Node.js + Express microservices** on the backend and **React 19 + JavaScript + Vite 8 + Tailwind CSS v4** on the frontend.

---

## Microservices Architecture

The backend is decomposed into 4 independent Express services communicating over HTTP/JSON and backed by **PostgreSQL + `pgvector`** (with automatic fallback to Node's built-in `node:sqlite` for zero-setup local development):

1. **`services/api-gateway` (Port `8000`):** Unified entry point, CORS allowlist, `X-Request-Id` tracing, streaming request proxy, and aggregated `/health` probes.
2. **`services/paper-service` (Port `8001`):** Multipart PDF ingestion (15 MB stream cap), `%PDF-` signature & encryption validation, `pdfjs-dist` page-by-page extraction (up to 500 pages), per-page 180/30 sliding-window chunking, UUID disk storage (`services/data/uploads/`), and paper CRUD / cascade deletion.
3. **`services/embedding-search-service` (Port `8002`):** Local CPU singleton embeddings using `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`, 384-d L2-normalized vectors in batches of 32), retryable pending-chunk indexing, and `pgvector` cosine distance / SQLite dot-product vector search.
4. **`services/rag-research-service` (Port `8003`):** Evidence-grounded RAG Q&A (`/api/chat/ask`) with `=== CONTEXT CHUNK ===` prompt fencing and regex `[S#]` citation scrubbing, plus Phase VI research intelligence (`/api/research/summarize`, `/compare`, `/analyze`, `/gaps`).
5. **`services/shared`:** Shared configuration loader (`config.js`), database abstraction (`db.js`), and error utilities (`errors.js`).

---

## Frontend Architecture (Pure JavaScript + React + Vite)

- **Framework:** React 19 (`.jsx` / `.js` — zero TypeScript)
- **Build Tool & Dev Server:** Vite 8 (with `/api` and `/health` proxy to API Gateway `:8000`)
- **Styling:** Tailwind CSS v4
- **Routing:** React Router v7 with `React.lazy` route code splitting across 8 pages (`/`, `/library`, `/chat`, `/search`, `/summarize`, `/compare`, `/analyze`, `/gaps`)
- **Server State:** TanStack Query v5
- **Markdown & Citations:** `react-markdown` + `remark-gfm` with interactive `[S1]` citation pills & slide-out `SourceDrawer`

---

## Running Locally

### 1. Install Dependencies
```powershell
cd "d:\Research Paper Assistant\services"
npm install

cd "d:\Research Paper Assistant\frontend"
npm install
```

### 2. Start All 4 Node.js Express Microservices
```powershell
cd "d:\Research Paper Assistant\services"
npm start
```
Services start on:
- API Gateway: `http://127.0.0.1:8000` (`/health` aggregates all downstream services)
- Paper Ingestion Service: `http://127.0.0.1:8001`
- Embedding & Search Service: `http://127.0.0.1:8002`
- RAG & Research Service: `http://127.0.0.1:8003`

### 3. Start the React + Vite Frontend
```powershell
cd "d:\Research Paper Assistant\frontend"
npm run dev
```
Open `http://localhost:5173`.

---

## Running Automated Tests

### Microservices Tests (`node --test`)
```powershell
cd "d:\Research Paper Assistant\services"
npm test
```

### Frontend Tests & Build (`vitest` + `vite build`)
```powershell
cd "d:\Research Paper Assistant\frontend"
npm test -- --run
npm run build
```

---

## Docker Compose Deployment
```bash
cp .env.example .env
docker compose up -d --build
```
Starts `db` (`pgvector/pgvector:pg16`), `embedding-search-service`, `paper-service`, `rag-research-service`, `api-gateway`, and `frontend` (`nginx:alpine` on port `8080`).
