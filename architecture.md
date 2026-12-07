# fYtchk — How the project works

> The "where is what" map. Updated every time the structure changes.
> **Status: Step 3 done. The server can save users + clothes (SQLite + Cloudinary). The app page doesn't use it yet (step 4).**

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
        │  /api/auth      ─────────┼──► SQLite file       users
        │  /api/wardrobe  ─────────┼──► SQLite file       your clothes' info + tags
        │                 ─────────┼──► Cloudinary        your clothes' photos
        └──────────────────────────┘
```

- **The browser only ever talks to our server.** The server holds every secret, in `server/.env`.
- **The database is one file:** `server/data/fytchk.db`. It's created automatically on first start and gitignored.
- **Photos** live on Cloudinary. The database only stores the photo's link.
- **Still to do:** `wardrobe.html` still keeps clothes in memory and doesn't use login (step 4).

---

## 2. File map

```
app/
├── index.html            Login + Register screen. Saves a login token, then opens wardrobe.html
├── wardrobe.html         THE APP: HTML + CSS + JavaScript in one file
├── README.md             How to run it
├── architecture.md       This file
├── CLAUDE.md             Rules for the AI assistant (local only, gitignored)
└── server/               The backend (Node.js + Express)
    ├── index.js          Starts the server, opens the database, plugs in the routes
    ├── db.js             Opens the SQLite file and creates the tables (users, clothing_items)
    ├── data/fytchk.db    The database itself (created automatically, gitignored)
    ├── .env              Secrets (gitignored — never committed)
    ├── .env.example      Template for .env
    ├── package.json      Libraries the server uses
    ├── services/         ← talks to OUTSIDE systems
    │   ├── gemini.js     The only place that talks to Gemini: prompts + model names
    │   └── cloudinary.js The only place that talks to Cloudinary: uploads photos
    ├── models/           ← talks to OUR database
    │   ├── User.js       findByUsername(), create()
    │   └── ClothingItem.js  listForUser(), create()
    ├── routes/           ← the addresses the browser calls
    │   ├── ai.js         /api/ai/tag, /api/ai/stylist, /api/ai/tryon
    │   ├── auth.js       /api/auth/register, /api/auth/login
    │   └── wardrobe.js   /api/wardrobe: list + add your clothes
    └── middleware/
        └── auth.js       The "bouncer": checks the login token before protected routes
```

**Rule of thumb:** *routes* receive requests and check them. *Services* talk to outside systems. *Models* read and write our database.

---

## 3. The database (SQLite)

Two tables, defined in `server/db.js`:

**`users`**
| column | what |
|---|---|
| `id` | number, given automatically |
| `username` | unique |
| `password_hash` | bcrypt hash, never the real password |
| `created_at` | when they signed up |

**`clothing_items`**
| column | what |
|---|---|
| `id` | number, given automatically |
| `user_id` | whose item it is (links to `users.id`; deleting a user deletes their items) |
| `image_url` | the Cloudinary link to the photo |
| `public_id` | Cloudinary's name for the photo (needed to delete it later) |
| `category`, `type`, `color`, `pattern`, `style` | the tags from Gemini |
| `created_at` | when it was added |

**To look inside:** install the VS Code extension "SQLite Viewer" and click `server/data/fytchk.db`.

---

## 4. Inside `wardrobe.html` (where to look)

Three parts: **`<style>`** (top), **HTML for the pages** (middle), **`<script>`** (bottom).

| Section in `<script>` | What it does | Key names |
|---|---|---|
| Server connection | Where the server is + one helper to call it | `SERVER_URL`, `postToServer()` |
| Global state | Everything the app remembers, **in memory only (for now)** | `wardrobe[]`, `selectedTopItem`, `numberOfOutfits` |
| Navigation | Switches between the 3 pages | `showPage()` |
| Wardrobe | Upload → spinner → server tags it → group by category | `generateAndStoreMetadata()`, `renderWardrobe()` |
| Stylist | Sends occasion + tags to the server, shows outfit cards | `findOutfitBtn` click handler, `renderOutfits()` |
| Wardrobe picker | Popup to pick a top/bottom from your wardrobe | `openWardrobeSelector()` |
| Try-On | Sends your photo + clothes to the server, shows the result | `runButton` click handler, `checkTryonReadiness()` |

---

## 5. The flows (step by step)

**Signing up / logging in** (`index.html`)
1. You enter a username + password → `POST /api/auth/register` (or `/login`).
2. `routes/auth.js` hashes/checks the password and saves/finds the user via `models/User.js`.
3. The server replies with a **token**. The browser saves it in `localStorage` and opens `wardrobe.html`.

**Saving a piece of clothing** (server ready; `wardrobe.html` connects in step 4)
1. `POST /api/wardrobe` with the photo + your token.
2. `middleware/auth.js` checks the token, so the server knows it's you.
3. At the same time: `services/cloudinary.js` stores the photo, and `services/gemini.js` tags it.
4. `models/ClothingItem.js` saves the link + tags under your user id.
5. If tagging fails, it's still saved as "Uncategorized", with a warning in the reply.

**Today's app flows** (`wardrobe.html`, until step 4)
- **Adding clothes:** photo → `POST /api/ai/tag` → tags → kept in browser memory.
- **Stylist:** occasion + tags → `POST /api/ai/stylist` → outfit cards.
- **Try-on:** your photo + clothes → `POST /api/ai/tryon` → generated image.

---

## 6. Server routes

| Route | Login needed? | Does | Status |
|---|---|---|---|
| `POST /api/auth/register` | no | Creates a user, returns a token | ✅ |
| `POST /api/auth/login` | no | Checks the password, returns a token | ✅ |
| `GET /api/wardrobe` | yes | Lists your saved clothes | ✅ |
| `POST /api/wardrobe` | yes | Saves one photo: Cloudinary + Gemini tags + database | ✅ |
| `POST /api/ai/tag` | no (step 4) | Photo → tags | ✅ |
| `POST /api/ai/stylist` | no (step 4) | Occasion + tags → outfits | ✅ |
| `POST /api/ai/tryon` | no (step 4) | Photos → generated image | ✅ |

**Error replies:** `400` = your request is missing something or wrong login. `401` = no or bad login token. `502` = an outside service (Gemini/Cloudinary) refused, and the message says why. `500` = something broke on our server.

**How login works (JWT):** login returns a signed token, and the browser saves it in `localStorage`. Protected requests send it in the `x-auth-token` header. `middleware/auth.js` checks it and sets `req.user.id`, so routes know who's asking. Tokens expire after 1 hour.

---

## 7. Secrets — all in `server/.env`

| Name | Used for |
|---|---|
| `GEMINI_API_KEY` | Gemini (`services/gemini.js`) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | photo storage (`services/cloudinary.js`) |
| `JWT_SECRET` | signing login tokens (`routes/auth.js`, `middleware/auth.js`) |
| `PORT` (optional) | server port, default 5000 |

---

## 8. Rebuild roadmap

| Step | What | Status |
|---|---|---|
| 1 | Project map + working rules | ✅ |
| 2 | Server calls Gemini, so the browser never sees the key | ✅ (needs a Gemini key with credits for real AI answers) |
| 3 | Database (SQLite) + saving clothes on the server | ✅ |
| 4 | Connect `wardrobe.html`: login required, wardrobe loads from + saves to the server | ⏳ |
| 5 | Stylist + Try-On use your saved wardrobe | ⏳ |
| 6 | Polish + deploy online | ⏳ |
