# fYtchk — How the project works

> The "where is what" map. Updated every time the structure changes.
> **Status: Step 2 done — all AI goes through our server. The browser no longer has any key.**

---

## 1. The big picture

```
┌──────────────── BROWSER ────────────────┐
│                                          │
│  index.html     login / register         │
│  wardrobe.html  THE APP                  │
│   ├─ Stylist                             │
│   ├─ My Wardrobe                         │
│   └─ Virtual Try-On                      │
└───────────────────┬──────────────────────┘
                    │ fetch → http://localhost:5000
                    ▼
        ┌──────────────────────────┐
        │  server/  (Express)      │
        │  /api/ai        ─────────┼──► Gemini (Google)   AI: tags, outfits, try-on
        │  /api/auth      ─────────┼──► MongoDB           users        ⚠ DB not set up yet
        │  /api/wardrobe  ─────────┼──► MongoDB + Cloudinary  saved clothes (not used yet)
        └──────────────────────────┘
```

- **The browser only ever talks to our server.** The server holds every secret, in `server/.env`.
- **Still to do:** clothes live only in the browser's memory, so a refresh loses them (step 3). Login exists but `wardrobe.html` doesn't use it (step 4).

---

## 2. File map

```
app/
├── index.html            Login + Register screen. Saves a login token, then opens wardrobe.html
├── wardrobe.html         THE APP: HTML + CSS + JavaScript in one file
├── README.md             How to run it
├── architecture.md       This file
├── CLAUDE.md             Rules for how the AI assistant works in this project
└── server/               The backend (Node.js + Express)
    ├── index.js          Starts the server, connects to MongoDB, plugs in the routes
    ├── .env              Secrets (gitignored — never committed)
    ├── .env.example      Template for .env
    ├── package.json      Libraries the server uses
    ├── services/
    │   └── gemini.js     ★ The ONLY place that talks to Gemini: prompts + model names
    ├── routes/
    │   ├── ai.js         ★ /api/ai/tag, /api/ai/stylist, /api/ai/tryon
    │   ├── auth.js       /api/auth/register, /api/auth/login
    │   └── wardrobe.js   /api/wardrobe — saved clothes (old code, rebuilt in step 3)
    ├── middleware/
    │   └── auth.js       The "bouncer": checks the login token before protected routes
    └── models/
        ├── User.js       What a user looks like in the database
        └── ClothingItem.js  What a saved clothing item looks like
```

**Rule of thumb:** *routes* receive requests and check them. *Services* do the actual work with outside systems. *Models* describe what's stored in the database.

---

## 3. Inside `wardrobe.html` (where to look)

Three parts: **`<style>`** (top), **HTML for the pages** (middle), **`<script>`** (bottom).

| Section in `<script>` | What it does | Key names |
|---|---|---|
| Server connection | Where the server is + one helper to call it | `SERVER_URL`, `postToServer()` |
| Global state | Everything the app remembers, **in memory only** | `wardrobe[]`, `selectedTopItem`, `numberOfOutfits` |
| Navigation | Switches between the 3 pages | `showPage()` |
| Wardrobe | Upload → spinner → server tags it → group by category | `generateAndStoreMetadata()`, `renderWardrobe()` |
| Stylist | Sends occasion + tags to the server, shows outfit cards | `findOutfitBtn` click handler, `renderOutfits()` |
| Wardrobe picker | Popup to pick a top/bottom from your wardrobe | `openWardrobeSelector()` |
| Try-On | Sends your photo + clothes to the server, shows the result | `runButton` click handler, `checkTryonReadiness()` |

**One wardrobe item in memory:**
```js
{ id, fileName, base64Data, mimeType, dataUrl, file,
  metadata: { category, type, color, pattern, style } }   // ← from Gemini, via the server
```

---

## 4. The three flows (step by step)

**A. Adding clothes** (My Wardrobe)
1. You pick photos. The browser turns each one into base64 text.
2. A spinner placeholder appears under "Processing...".
3. `wardrobe.html` → `POST /api/ai/tag` → `routes/ai.js` → `services/gemini.js` `tagClothing()` → Gemini.
4. The tags come back. The item goes into `wardrobe[]` and the page regroups by category. If it fails, you see the reason and the item goes under "Uncategorized".

**B. Getting outfits** (Stylist)
1. You type an occasion and choose 1–6 outfits.
2. Only the **tags** (no photos) go: `POST /api/ai/stylist` → `suggestOutfits()`.
3. The reply is `{ outfits: [{ selectedTopId, selectedBottomId, reasoning }] }`, shown as cards, each with **Try On This Outfit**.

**C. Trying on** (Virtual Try-On)
1. You upload your photo and pick a top + bottom (or a one-piece).
2. `POST /api/ai/tryon` with `{ person, top, bottom }` → `tryOn()` → the Gemini image model.
3. The generated image comes back and gets shown.

---

## 5. Server routes

| Route | Login needed? | Does | Status |
|---|---|---|---|
| `POST /api/ai/tag` | no (step 4) | Photo → tags | ✅ |
| `POST /api/ai/stylist` | no (step 4) | Occasion + tags → outfits | ✅ |
| `POST /api/ai/tryon` | no (step 4) | Photos → generated image | ✅ |
| `POST /api/auth/register` | no | Creates a user (password hashed), returns a token | needs MongoDB |
| `POST /api/auth/login` | no | Checks the password, returns a token | needs MongoDB |
| `GET /api/wardrobe` | yes | Lists your saved clothes | needs MongoDB |
| `POST /api/wardrobe/upload` | yes | Old upload code. **Broken**, rebuilt in step 3 | ❌ |
| `POST /api/wardrobe/stylist` | yes | Old stylist code. **Replaced by `/api/ai/stylist`**, removed in step 3 | ❌ |

**Error replies:** `400` = your request is missing something. `502` = Gemini refused (the message says why, e.g. "credits depleted"). `500` = something broke on our server.

**How login works (JWT):** login returns a signed token, and the browser saves it in `localStorage`. Protected requests send it in the `x-auth-token` header. `middleware/auth.js` checks it and tells the route which user is asking.

---

## 6. Secrets — all in `server/.env`

| Name | Used for |
|---|---|
| `GEMINI_API_KEY` | Gemini (read in `services/gemini.js`) |
| `MONGO_URI` | database connection |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | image storage |
| `JWT_SECRET` | signing login tokens |
| `PORT` (optional) | server port, default 5000 |

---

## 7. Rebuild roadmap

| Step | What | Status |
|---|---|---|
| 1 | Project map + working rules | ✅ |
| 2 | Server calls Gemini, so the browser never sees the key | ✅ (waiting on a Gemini key with credits for a full test) |
| 3 | Uploads saved to Cloudinary + MongoDB (survive refresh) | ⏳ needs a new MongoDB |
| 4 | Connect login: wardrobe belongs to your account, AI routes need login | ⏳ |
| 5 | Stylist + Try-On use your saved wardrobe | ⏳ |
| 6 | Polish + deploy online | ⏳ |
