# LECTURE TO NOTE

**Turn Lectures Into Knowledge.**

AI-powered study assistant for students of any field. Upload lectures and study materials, convert them into structured notes, and ask questions with **ASK ME** — while keeping processed knowledge even after temporary raw files are deleted.

## Features

- Upload audio, video, PDF, DOCX, TXT, Markdown, images, public links, or pasted text
- Modular speech-to-text (Whisper-compatible)
- Gemini-powered analysis, notes, and ASK ME chatbot
- Session history with search, rename, archive, delete
- Temporary raw upload cleanup after processing
- Persistent session knowledge, notes, chat, and generated files
- Export to Markdown, TXT, PDF, DOCX
- Exam question generator and flashcards
- Light/dark theme, responsive desktop-first UI

## Architecture

```text
lecture-to-note/
├── frontend/          # React + Vite + TypeScript + Tailwind
├── backend/           # Express + TypeScript API
├── shared/            # Shared types
├── temp/uploads/      # Temporary raw files (auto-deleted)
├── temp/processing/
├── generated/         # User-generated downloads
└── data/sessions/     # Persistent session JSON (dev)
```

**Core principle:** raw uploads are temporary. Processed knowledge, notes, and conversation context persist.

Pipeline:

```text
Upload → Validate → Temp storage → Extract / Transcribe → Clean → Chunk
→ Gemini analysis → Structured knowledge → Notes → Session save → Delete raw file
```

## Requirements

- Node.js 18+
- npm 9+
- Gemini API key ([Google AI Studio](https://aistudio.google.com/apikey))
- Optional: Whisper-compatible API for audio/video transcription

## Installation

```bash
cd "LECTURE TO NOTE LLM"
npm install
copy .env.example .env
```

Edit `.env` and set:

```env
GEMINI_API_KEY=your_key_here
```

Build shared types (also done automatically via workspace when needed):

```bash
npm run build -w shared
```

## Environment variables

See `.env.example` for the full list.

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Server-side Gemini access (never exposed to frontend) |
| `GEMINI_MODEL` | Model name (default `gemini-3.8-flash`) |
| `WHISPER_PROVIDER` | `local` or `whisper_api` |
| `WHISPER_API_KEY` | OpenAI-compatible Whisper key |
| `WHISPER_API_URL` | Optional custom transcription endpoint |
| `TEMP_FILE_RETENTION_MINUTES` | Abandoned upload cleanup window |
| `MAX_FILE_SIZE_MB` | Upload size limit |
| `TEMP_UPLOAD_DIR` | Temporary upload directory |
| `GENERATED_FILES_DIR` | Generated document directory |
| `SESSIONS_DIR` | Session persistence directory |

## Gemini setup

1. Create an API key in Google AI Studio.
2. Put it in `.env` as `GEMINI_API_KEY`.
3. All Gemini calls run on the backend only.

## Whisper setup

**Option A — API**

```env
WHISPER_PROVIDER=whisper_api
WHISPER_API_KEY=sk-...
```

**Option B — Sidecar transcript (local/dev)**

Place a `.txt` file next to the uploaded media with the same basename (the local provider will pick it up during processing).

**Option C — Unconfigured**

Audio/video still uploads; the system records a clear setup message so PDF/TXT workflows remain usable.

## Local development

```bash
# terminal: run API + UI together
npm run dev
```

- Frontend: http://localhost:5173  
- Backend: http://localhost:4000  
- Health: http://localhost:4000/api/health  

Seed demo sessions:

```bash
npm run seed
```

Manual temp cleanup:

```bash
npm run cleanup
```

## Main API

| Method | Path | Description |
|---|---|---|
| POST | `/api/upload` | Upload files |
| POST | `/api/process` | Start processing |
| GET | `/api/process/:id/status` | Real processing status |
| GET | `/api/session/:id` | Get session |
| POST | `/api/chat` | ASK ME |
| POST | `/api/generate-notes` | Regenerate notes |
| POST | `/api/generate-questions` | Exam questions |
| POST | `/api/generate-flashcards` | Flashcards |
| POST | `/api/generate-document` | Export PDF/DOCX/MD/TXT |
| GET | `/api/history` | Session history |
| DELETE | `/api/session/:id` | Delete session |
| GET | `/api/privacy` | Privacy summary |

## File storage configuration

Development uses the local filesystem via `LocalStorageProvider`.

Production can swap in object storage or a database-backed session store without changing UI/business flow — storage is interface-based:

- Temporary raw uploads
- Generated artifacts
- Session knowledge JSON (or later PostgreSQL / MongoDB / Supabase)

## Cleanup configuration

After successful processing, original uploads are deleted immediately.

Abandoned files older than `TEMP_FILE_RETENTION_MINUTES` are removed by the scheduled cleanup job (`CLEANUP_INTERVAL_MINUTES`).

Generated notes/files are **not** auto-deleted.

## Security considerations

- API keys only on the server
- File type + size validation
- Filename sanitization
- Rate limiting on API
- Uploaded documents treated as untrusted data (prompt-injection resistant system instructions)
- User-facing errors never expose raw stack traces

## Production deployment

1. Set production env vars (`NODE_ENV=production`, strong secrets, correct `CORS_ORIGIN`).
2. `npm run build`
3. Serve frontend `frontend/dist` with any static host / reverse proxy.
4. Run backend with `npm run start -w backend` (or a process manager).
5. Point a reverse proxy so `/api` reaches the backend.
6. Configure durable object storage and a real DB provider when scaling.

## Troubleshooting

**AI unavailable**  
Check `GEMINI_API_KEY` and network access to Google AI.

**Audio not transcribed**  
Configure `WHISPER_*` or provide a sidecar `.txt` transcript.

**Link unavailable**  
Only public links are fetched; private/authenticated content is not accessed.

**Upload rejected**  
Confirm extension is supported and file is under `MAX_FILE_SIZE_MB`.

**Session missing after refresh**  
Ensure `data/sessions` is writable and not wiped between restarts.

## MVP phases

- **Phase 1 (implemented):** UI, upload, extraction, Whisper module, Gemini notes, ASK ME, history, temp deletion
- **Phase 2:** deeper exam tools / flashcard UI polish
- **Phase 3:** richer PPTX and export templates
- **Phase 4:** embeddings / vector retrieval

## License

Private project — all rights reserved unless otherwise specified.
