# Doclarity – AI-Powered Legal Document Intelligence Platform

**Doclarity** is an AI-powered legal document intelligence platform designed to simplify the process of understanding, analyzing, and managing legal documents. It allows users to upload PDF and DOCX files, generate structured analysis reports, compare documents, and interact with saved reports through an AI-powered chatbot.

The platform combines document processing, authentication, database persistence, and AI-assisted analysis to provide a more organized and accessible legal document management experience.

## Key Features

- **Secure Authentication:** Email/password and Google sign-in with JWT-based authentication.
- **Document Upload:** Upload and process PDF and DOCX legal documents.
- **AI-Powered Analysis:** Generate structured reports to help users understand document content.
- **Document Comparison:** Compare multiple documents and identify important differences.
- **AI Document Chatbot:** Ask questions and receive context-aware responses based on saved document reports.
- **My Documents Dashboard:** View and manage previously uploaded documents.
- **Persistent Storage:** Store user information, document metadata, and analysis reports in MongoDB.
- **Document Management:** Reopen saved reports, track processing status, and delete documents.
- **Secure Data Access:** Implement ownership-based authorization to ensure users can access only their own documents.
- **OCR Support:** Support text extraction from scanned documents using Tesseract OCR.

## Screenshots

<!-- Add your actual application screenshots here -->

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, React Router |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, Google OAuth |
| API Communication | Axios, REST APIs |
| Document Processing | PDF and DOCX Parsing |
| OCR | Tesseract |
| AI Integration | Google Gemini, Ollama |
| Deployment | Docker, Railway |

## System Architecture

```text
             User
               |
               v
       React Frontend (Vite)
               |
          Axios / REST API
               |
               v
       Node.js + Express
               |
       Authentication & 
       Authorization Layer
               |
        +------+------+
        |             |
        v             v
     MongoDB       File Storage
        |             |
     User Data     PDF / DOCX
     Documents     Uploaded Files
     Reports
        |
        v
   Document Analysis
   AI Integration
   OCR Processing
   Document Comparison
   AI Chatbot
```

## How the Application Works

1. **User Authentication:** Users register or sign in through email/password or Google authentication.
2. **Document Upload:** Authenticated users upload legal documents in PDF or DOCX format.
3. **Document Processing:** The backend extracts document content using the existing parsing and OCR services.
4. **AI Analysis:** The extracted content is processed to generate a structured analysis report.
5. **Database Storage:** User information, document metadata, and completed analysis reports are stored in MongoDB.
6. **Document Management:** Users can access their uploaded documents and reopen previously generated reports.
7. **AI Chatbot:** Users can ask questions about saved reports and receive document-aware responses.
8. **Document Comparison:** Users can compare documents to understand differences in their content.

## Database and Storage

MongoDB is used for persistent storage of:

- User account information.
- Uploaded document metadata.
- Document processing status.
- Generated analysis reports.

The actual PDF and DOCX files are maintained separately in a configurable file-storage directory. Mongoose is used to define schemas and manage database operations.

## API Development

The backend provides REST APIs for:

| Method | Endpoint | Functionality |
|---|---|---|
| POST | `/api/upload` | Upload documents |
| POST | `/api/analyze` | Analyze uploaded documents |
| GET | `/api/documents` | Retrieve user documents |
| GET | `/api/documents/:documentId` | Retrieve saved document reports |
| DELETE | `/api/documents/:documentId` | Delete documents |
| GET | `/api/analyze/:docId` | Retrieve analysis reports |
| POST | `/api/chat` | Interact with the document-aware chatbot |

All protected document operations enforce authentication and document ownership checks.

## Installation and Setup

**Prerequisites**
- Node.js 20+
- npm
- MongoDB or MongoDB Atlas
- Git

**1. Clone the repository**

```bash
git clone https://github.com/tejaldeore07/Doclarity.git
cd Doclarity
```

**2. Configure environment variables**

Create the environment files using the provided examples:

- `server/.env.example` → `server/.env`
- `client/.env.example` → `client/.env`

Configure MongoDB, JWT authentication, and the required AI/OCR settings.

**3. Start the backend**

```bash
cd server
npm install
npm run dev
```

**4. Start the frontend**

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Open the frontend URL displayed in the terminal.

## Testing and Verification

The application has been tested across its major backend and frontend workflows.

- Backend test suite: 8 passed, 0 failed, 1 skipped.
- Frontend production build completed successfully.
- MongoDB Atlas connectivity verified.
- User registration and login tested.
- Authenticated document upload and analysis verified.
- Document ownership and access restrictions verified.
- Saved reports successfully retrieved after backend restart.
- Document deletion verified against both database records and uploaded files.
- Frontend/backend API integration tested.

**Note:** The PDF fixture test remains skipped because the sample PDF is unavailable. The live synthetic document workflow used DOCX content and local rule-based analysis rather than testing external AI providers.

## Development and Contributions

I worked on extending and improving Doclarity with additional backend functionality and persistent document management capabilities.

My development work includes:

- Implementing MongoDB integration using Mongoose.
- Developing user and document persistence.
- Implementing ownership-based document access control.
- Developing APIs for document history and report retrieval.
- Integrating persistent document records with the frontend dashboard.
- Implementing document deletion and file cleanup.
- Testing authentication, database operations, and API workflows.
- Verifying application behaviour across backend restarts.

**Original Project Attribution:** Doclarity was originally developed collaboratively by Tejal Deore and Mohit Khairnar. The current working version includes further development and enhancements by Tejal Deore, with permission. The original project license is retained in the repository.

---

**Developed and maintained by Tejal Deore**

GitHub: [@tejaldeore07](https://github.com/tejaldeore07)
