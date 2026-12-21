# Doclarity

Doclarity is an AI-assisted legal document analysis app. Signed-in users can upload a PDF or DOCX, review a structured report, compare documents, and ask questions about saved reports.

## Attribution and assessment contributions

The original Doclarity project was created by **Tejal Deore** and  **Mohit Khairnar** and is used and extended with his permission. The original project license is retained in [`LICENSE`](LICENSE). The Frigga Cloud assessment changes in this working copy add MongoDB/Mongoose user persistence, document metadata and report persistence, ownership-protected document APIs, and the My Documents dashboard. Existing document parsing, OCR, AI analysis, comparison, and chatbot services are retained.

Code0 development evidence must describe actual Code0 use and independent verification. Add 3–5 dated activities here after doing them in VS Code; do not treat this README as evidence until those entries are completed.

## Features

- Email/password and Google authentication with JWT-protected API operations.
- PDF and DOCX upload, parsing, OCR support, AI analysis, and document comparison.
- Persistent user records and document metadata/analysis results in MongoDB.
- Per-user history with report reopening after page refresh or server restart.
- Document deletion that removes the associated local file and database record.
- Document-aware chat loads the saved report from the API and checks ownership. If the in-memory search index was lost during a server restart, it rebuilds that temporary index from the owned saved file.
- Processing, completed, and failed document states with user-facing errors.

## Technologies and architecture

- **Frontend:** React, Vite, React Router, Axios, Tailwind CSS.
- **Backend:** Node.js, Express, Mongoose, Multer, JWT verification.
- **Database:** MongoDB. User records and document metadata/results are stored in MongoDB; uploaded files remain in a configurable file-storage directory.
- **Analysis:** Existing PDF/DOCX parsing, Tesseract OCR support, local structured analysis, and Gemini/Ollama integrations.

```text
client (React/Vite)
  └─ Axios /api requests with Bearer JWT
       └─ server (Express)
            ├─ auth and document ownership checks
            ├─ MongoDB via Mongoose (users, document metadata, analysis)
            └─ UPLOAD_DIR (PDF/DOCX bytes)
```

The server connects to MongoDB before listening. On first startup, it imports valid records from the legacy `server/data/users.json` file using each existing UUID as the MongoDB `_id`. The JSON file is retained as a recovery copy; later changes use MongoDB. Never commit that file or private upload data.

## Requirements

- Node.js 20 or later and npm.
- A reachable MongoDB instance, either local or MongoDB Atlas.
- Existing optional AI/OCR dependencies and settings for the analysis features you use. Gemini and Ollama settings remain supported.

## Local setup

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`. For local MongoDB, the example URI is `mongodb://127.0.0.1:27017/doclarity`. For Atlas, URL-encode reserved characters in the database password before placing it in the URI.
2. Keep the existing server AI/OCR settings you need. Set a private `AUTH_JWT_SECRET`; do not commit `.env` files.
3. Copy `client/.env.example` to `client/.env` and set the Google client ID only if using Google sign-in.
4. Install and run the backend and frontend in separate terminals:

```powershell
cd server
npm ci
npm test
npm run dev
```

```powershell
cd client
npm ci
npm run dev
```

Open the Vite URL shown in the client terminal. The API health endpoint is `http://localhost:5000/api/health`.

Alternatively, with Docker Desktop installed, run `docker compose up --build` from the project root. The development Compose file starts a local MongoDB service with a named data volume and limits its published port to the local machine.

### Database and file persistence

MongoDB stores account records, file metadata, upload status, and completed report JSON. It does not store the uploaded file bytes in this implementation. Those bytes are saved under `server/uploads` by default. Set `UPLOAD_DIR` to a durable location if the app runs in a container or hosted environment. The included production Docker Compose file uses the named `doclarity_uploads` volume. A hosted deployment with ephemeral disk needs a persistent volume or an object-storage adapter before it can promise long-term file retention.

## API routes added or secured

| Method and route | Purpose |
|---|---|
| `POST /api/upload` | Authenticated PDF/DOCX upload and metadata creation |
| `POST /api/analyze` | Authenticated analysis of an owned saved upload |
| `GET /api/documents` | List the signed-in user’s documents |
| `GET /api/documents/:documentId` | Fetch an owned document and saved report |
| `DELETE /api/documents/:documentId` | Delete an owned document and its stored file |
| `GET /api/analyze/:docId` | Fetch a saved report through the existing analysis route |
| `POST /api/chat` | Authenticated chat; saved document context is loaded by owned ID |

Quick text/image analysis remains available through the existing routes and is not saved to the document history. Comparison remains available to authenticated users.

## Tests and current verification

Run backend tests with `cd server; npm test` and build the frontend with `cd client; npm run build`.

The included tests cover API health, rejecting unauthenticated upload/history/analysis/chat/compare requests, owner-scoped document queries, Mongoose schema validation, and refusal to start a Mongo connection without a URI. Latest run: **8 passed, 0 failed, 1 skipped**. The PDF fixture test was skipped because its sample file is absent from the archive. The frontend production build completed successfully; Vite reported a large JavaScript chunk warning.

## Environment variables

See [`server/.env.example`](server/.env.example) and [`client/.env.example`](client/.env.example). Existing Gemini, Ollama, analysis, OCR, Python, Google OAuth, and CORS configuration names are retained. Never add credentials to screenshots, Git commits, or public issue reports.

## Deployment

- Docker/VPS: see [`DEPLOYMENT.md`](DEPLOYMENT.md) and [`docker-compose.prod.yml`](docker-compose.prod.yml). Configure `MONGODB_URI` and durable `UPLOAD_DIR` storage.
- Railway: see [`RAILWAY.md`](RAILWAY.md). Configure MongoDB and mount durable storage for uploads or use object storage; Railway’s ordinary container filesystem is not a durable document archive.

## Current verification status

- Latest Atlas connection: **passed** using the configured application database user. No URI or credential value was printed.
- Live synthetic DOCX workflow: **passed**. Two temporary accounts registered and logged in; the authenticated upload wrote a document record and file; the local rule-based analysis completed and its report was stored in MongoDB; the owner retrieved the report and saw it in history; the second account received 404 for retrieval and deletion; the report remained available after stopping and restarting the backend process; and owner deletion removed both the MongoDB record and uploaded file. Temporary accounts and test document were cleaned up.
- Vite frontend/backend integration: **passed** for the API proxy. The dev server served the frontend and `/api/health` through Vite returned the backend health response. (A literal `Doclarity` text check on the served HTML was not used as a pass condition.)
- Backend test suite: **8 passed, 0 failed, 1 skipped**. The skipped test requires the sample PDF fixture, which is absent from this archive. The frontend production build passed on the latest build run with a large JavaScript chunk warning.
- The live analysis test disabled Ollama and Gemini and used the application's local rule-based analysis path; it did not test external AI providers. The upload test used synthetic DOCX content, not a real legal document or PDF.
- This archive did not include the sample PDF fixture, so PDF parser regression testing is skipped.
- `server/.env` and `client/.env` are ignored by Git and are not tracked. Keep all credentials private and out of commits.
- Code0 activity evidence still needs to be recorded after real Code0-assisted tasks and independent verification.
- The Vite production build reports a large JavaScript chunk warning; it does not prevent the build.
