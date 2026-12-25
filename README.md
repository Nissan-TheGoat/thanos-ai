# THANOS AI

One chat box. Google login. The app picks the right AI for each request:
code goes to a coding model, images to an image model, web research to a search model.

## Architecture

- **Frontend:** React + Vite (`src/`), Google sign-in via Firebase Auth
- **Backend:** Vercel serverless function (`api/chat.js`) holds the API keys, checks the Firebase login token, enforces daily limits, classifies the request, and routes it
- **AI gateway:** OpenRouter (one API key for many models)
- **Model choice:** edit `api/config.js`

> GitHub Pages only serves static files, so it can't run `api/chat.js`. Host on **Vercel** (free), which deploys straight from GitHub.

## 1. Firebase setup (Google login)

1. Go to https://console.firebase.google.com and create a project.
2. **Build → Authentication → Get started → Google → Enable.**
3. **Project settings → General → Your apps → Web app.** Copy the config values into `VITE_FIREBASE_*`.
4. **Project settings → Service accounts → Generate new private key.** Paste the whole JSON (on one line) into `FIREBASE_SERVICE_ACCOUNT`.
5. **Authentication → Settings → Authorized domains:** add your Vercel domain (for example `thanos-ai.vercel.app`). Without this, login fails in production.

## 2. OpenRouter key

1. Sign up at https://openrouter.ai and create a key.
2. Free models need no credit. Paid models (Claude, Gemini image) need a small balance.

## 3. Run locally

```bash
npm install
cp .env.example .env.local      # fill in the VITE_* values
npm i -g vercel
vercel dev                      # runs the frontend and /api together
```

Set `OPENROUTER_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, and the other server values in `.env.local` as well. `vercel dev` reads them.

## 4. Push to GitHub

```bash
git init
git add .
git commit -m "Initial Thanos AI"
git branch -M main
git remote add origin https://github.com/YOUR_USER/thanos-ai.git
git push -u origin main
```

Never commit `.env` files. `.gitignore` already excludes them.

## 5. Deploy to Vercel (HTTPS)

1. https://vercel.com → **Add New → Project → Import** your GitHub repo.
2. Framework: **Vite** (auto-detected).
3. **Environment Variables:** add every line from `.env.example`. Set `APP_URL` to your Vercel URL.
4. Click **Deploy**. You get an `https://….vercel.app` link.
5. Add that domain in Firebase → Authentication → Authorized domains (step 1.5).

Every `git push` to `main` redeploys automatically.

## Free vs paid

- `USE_FREE_MODELS=true`: free OpenRouter models. Image generation is off.
- `USE_FREE_MODELS=false`: paid models in `api/config.js`. Add credit on OpenRouter.

Free model IDs change, so check https://openrouter.ai/models?max_price=0 if a model stops responding.

## Known limits

- **Daily limits are in memory.** They reset when the server restarts. For strict limits, store counts in Firestore or Upstash Redis.
- **Video generation is not included.** OpenRouter doesn't offer it. You'd add Google's Veo API as a separate route.
- **Claude is not free.** Free routing uses other models. Claude becomes available when you turn on paid mode and add credit.
- Keep API keys only in Vercel or `.env.local`. If a key leaks, rotate it right away.
