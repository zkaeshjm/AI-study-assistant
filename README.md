# AI Study Assistant

Open-source, hybrid LLM study assistant built with **Next.js + FastAPI + PostgreSQL + FAISS**, designed to run locally with **Ollama** and switch to **NVIDIA NIM** when online inference is available.

## What it does

AI Study Assistant turns chat prompts, PDFs, and study topics into an end-to-end learning workspace:

- Chat-based explanations with step-by-step breakdowns and examples
- Topic explanation mode for definitions, summaries, and real-world use cases
- Quiz generation with MCQs and short-answer questions
- PDF RAG with text extraction, chunking, embeddings, and vector retrieval
- Progress tracking for queries, quiz scores, and topics
- Offline-first behavior with Ollama fallback when NIM is unavailable
- Urdu language support and voice input in the browser
- Dark/light mode with a custom responsive UI

## Architecture

```mermaid
flowchart LR
  UI[Next.js App Router UI] --> API[Next.js /api proxy]
  API --> PY[FastAPI Service]
  PY --> PG[(PostgreSQL)]
  PY --> RS[(Redis cache)]
  PY --> VS[FAISS / local vector store]
  PY --> NIM[NVIDIA NIM]
  PY --> OL[Ollama]
```

## Project structure

```text
/frontend   Next.js app
/backend    FastAPI service
/database   PostgreSQL schema
/docker     Docker build files
/shared     Cross-app TypeScript contracts
```

## Setup

### 1. Copy environment variables

Create a local `.env` from the example file and fill in any optional values you want to use:

- `DATABASE_URL=postgresql://...`
- `NIM_API_URL=`
- `NIM_API_KEY=`
- `OLLAMA_URL=`
- `REDIS_URL=`

### 2. Run with Docker

```bash
docker compose up --build
```

Then open:

- Frontend: http://localhost:3000
- FastAPI docs: http://localhost:8000/docs
- Health check: http://localhost:8000/health

### 3. Run locally without Docker

Backend:

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

## Environment variables

The app reads the following variables:

- `DATABASE_URL` for PostgreSQL
- `NIM_API_URL` and `NIM_API_KEY` for NVIDIA NIM chat completions
- `OLLAMA_URL` and `OLLAMA_CHAT_MODEL` for offline fallback
- `REDIS_URL` for optional caching
- `BACKEND_URL` / `NEXT_PUBLIC_BACKEND_URL` for the Next.js proxy layer
- `STORAGE_DIR`, `UPLOAD_DIR`, and `VECTOR_DIR` for local persistence

## Features

### Chat mode

Ask for explanations, examples, and step-by-step breakdowns. The backend routes short prompts to the local model and uses NIM for longer or more complex prompts when available.

### Topic explanation mode

Use the same chat page to request structured explanations with:

- Definition
- Explanation
- Real-world examples
- Summary

### Quiz generator

Generate MCQs and short-answer questions by difficulty level:

- Easy
- Medium
- Hard

### RAG over PDFs and notes

Uploaded PDFs are:

- Extracted with PyMuPDF or pdfplumber
- Chunked into study-sized passages
- Embedded with sentence-transformers
- Indexed with FAISS or a NumPy fallback if FAISS is not available
- Retrieved back into prompts as top-k context

### Progress tracking

The PostgreSQL schema stores:

- Users
- Queries
- Responses
- Quizzes
- Quiz results
- Documents

The dashboard shows:

- Query usage over time
- Quiz score trends
- Topic breakdowns
- Recent queries and uploads

### Offline mode

If the network is unavailable or NIM is not configured, the backend falls back to Ollama. If Ollama is also unavailable, the service still returns a template-based response so the app remains usable.

### Bonus capabilities

- Urdu language mode
- Browser voice input using the Web Speech API
- Dark/light mode

## Screenshots

Dashboard:

![Dashboard](docs/screenshots/dashboard.png)

Chat:

![Chat](docs/screenshots/chat.png)

Upload:

![Upload](docs/screenshots/upload.png)

Quiz:

![Quiz](docs/screenshots/quiz.png)

## Business value

This application is useful for students, tutors, and internal learning teams because it combines:

- Fast, low-cost local inference
- Retrieval over custom study material
- Structured quiz generation and progress tracking
- A single, maintainable open-source stack
- Docker-first deployment for repeatable local or team environments

## Notes

- The persistent RAG index defaults to a local embedding model for offline parity.
- NVIDIA NIM is used for chat/completion inference when available.
- PostgreSQL is the only relational database in the stack.
- Redis is optional; the backend transparently falls back to an in-memory cache if Redis is unavailable.
