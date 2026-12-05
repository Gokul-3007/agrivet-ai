# AgriVet AI

AgriVet AI is a livestock-record application with a React frontend and Express/MongoDB backend. The disease-assessment feature is unavailable until a validated veterinary model is integrated; the app does not return rule-based diagnoses. AI Assistant replies require a configured Groq service and are informational, not veterinary advice.

## Local setup

Use PowerShell from the project root. Install dependencies and copy the environment templates:

```powershell
npm ci --prefix backend
npm ci --prefix frontend
if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
if (-not (Test-Path frontend\.env)) { Copy-Item frontend\.env.example frontend\.env }
```

Set `MONGODB_URI` and a unique `JWT_SECRET` in `backend\.env`. The backend explicitly selects the `agrivet_ai` database. `DEMO_MODE=false` is required for real accounts and the production health check. Set `VITE_API_URL=http://localhost:5000/api` in `frontend\.env` for local development.

Run the backend and frontend in separate PowerShell terminals:

```powershell
npm run dev --prefix backend
npm run dev --prefix frontend
```

The backend listens on port 5000 locally and binds to `0.0.0.0`; Render supplies its production `PORT`. Vite uses a strict port to avoid silently starting a duplicate development server on another port.

## Database

The backend connects to the `agrivet_ai` database regardless of the database path in `MONGODB_URI`. The existing records were copied from the original `test` database into `agrivet_ai`; the source records were left unchanged.

For Atlas, use a least-privilege database user and allow the deployed Render service's outbound IP ranges in Atlas Network Access. Do not use an unrestricted `0.0.0.0/0` rule for production. The health endpoint reports the backend and MongoDB status; it returns HTTP 503 until MongoDB is connected and `DEMO_MODE=false`.

## Google sign-in

Create a Google OAuth **Web application** client:

- Add `http://localhost:5173` and the exact production frontend origin as authorized JavaScript origins.
- Set the same client ID as `GOOGLE_CLIENT_ID` in the backend and `VITE_GOOGLE_CLIENT_ID` in the frontend.
- The current ID-token verification flow does not use a Google client secret or redirect URI.

Google sign-in requires a configured client ID and a healthy backend/database. Verify sign-in on the deployed site after configuring the exact production origin.

## Render backend deployment

The root `render.yaml` is configured for a Render Node.js Web Service:

| Setting | Value |
| --- | --- |
| Service name | `agrivet-ai-backend` |
| Branch | `main` |
| Root Directory | `backend` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/api/healthz` |
| Auto deploy | On commit |
| Runtime | Node.js 22 or 24, as allowed by `backend/package.json` |

Set or confirm these Render environment variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `DEMO_MODE` | `false` |
| `CLIENT_URL` | `https://agrivet-ai.vercel.app` |
| `MONGODB_URI` | Atlas connection string; the backend selects `agrivet_ai` |
| `GOOGLE_CLIENT_ID` | Same public client ID used by Vercel |
| `GROQ_API_KEY` | Secret; optional, but chat is unavailable without it |
| `GROQ_MODEL` | `openai/gpt-oss-120b` |
| `JWT_SECRET` | Generate a unique secret of at least 32 characters |
| `JWT_EXPIRES_IN` | `15m` |

The existing service's assigned URL is `https://agrivet-ai-backend.onrender.com`. After deployment, check `https://agrivet-ai-backend.onrender.com/api/healthz`; expect HTTP 200 with `demoMode: false` and `mongoConnected: true`.

## Vercel frontend deployment

In the Vercel project settings, set **Root Directory** to `frontend`. [frontend/vercel.json](./frontend/vercel.json) specifies `npm ci`, `npm run build`, and `dist` as the output directory.

Set these Vercel Production environment variables:

```text
VITE_API_URL=https://agrivet-ai-backend.onrender.com/api
VITE_GOOGLE_CLIENT_ID=<same-client-id-as-render>
```

Redeploy after changing environment variables. Production builds require a valid HTTPS API URL; they have no localhost API fallback. `VITE_SOCKET_URL` is not currently used by the frontend and should not be set unless Socket.IO client functionality is added.

## AI feature availability

- **Disease Detection:** returns an explicit unavailable response until an actual validated veterinary model is integrated. It does not infer a disease or risk level from entered measurements. No assessment can be saved without that model.
- **AI Assistant:** requires a working server-side Groq API key. If the provider is missing or unavailable, the API reports an error instead of returning canned offline answers. Chat is general information, not diagnosis or treatment advice.
- `ai-service/main.py` also reports unavailable; it does not load or claim to contain a trained model.

Do not present a future model as validated without appropriate expert review, representative data, and documented validation.

## Environment files and verification

Private `.env` files, Vercel state, logs, dependencies, and build outputs are excluded by `.gitignore`. Only sanitized `.env.example` templates should be committed. Never place server secrets in frontend variables.

Run local checks from the project root:

```powershell
npm test --prefix backend
npm run build --prefix frontend
npm run lint --prefix frontend
npm audit --omit=dev --prefix backend
npm audit --omit=dev --prefix frontend
```

The existing Render service is `agrivet-ai-backend` at `https://agrivet-ai-backend.onrender.com`. Reuse it rather than creating a duplicate. Apply the configuration in Render's existing service settings and verify the live health endpoint after deployment.

## Original Vite starter notes

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
