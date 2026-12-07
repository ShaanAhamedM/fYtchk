# fYtchk — How the project works

> The "where is what" map. Updated every time the structure changes.
> **Status: Step 5 done. Everything works end to end. The AI answers just need a Gemini key with credits.**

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
- **Every request carries your login token**, so the server knows whose wardrobe it is. Without a token you're sent to `index.html`.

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
    │   └── cloudinary.js The only place that talks to Cloudinary: uploadImage(), deleteImage(), downloadImage()
    ├── models/           ← talks to OUR database
    │   ├── User.js       findByUsername(), create()
    │   └── ClothingItem.js  listForUser(), create(), findForUser(), remove()
    ├── routes/           ← the addresses the browser calls
    │   ├── ai.js         /api/ai/stylist, /api/ai/tryon
    │   ├── auth.js       /api/auth/register, /api/auth/login
    │   └── wardrobe.js   /api/wardrobe: list, add + delete your clothes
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
| Server connection | Login check, calls to the server with your token, logout | `token`, `callServer()`, `getFromServer()`, `postToServer()`, `deleteFromServer()`, `logout()` |
| Safety | Makes AI-written text safe to show (stops it being treated as HTML) | `escapeHtml()` |
| Global state | What the page is showing right now (a copy of what's on the server) | `wardrobe[]`, `selectedTopItem`, `selectedBottomItem`, `personImage`, `numberOfOutfits` |
| Navigation | Switches between the 3 pages, logout button | `showPage()` |
| Wardrobe | Upload → spinner → server saves + tags it → group by category. ✕ on hover removes an item (click twice) | `saveToWardrobe()`, `renderWardrobe()`, `deleteItem()` |
| Stylist | Sends the occasion to the server, shows outfit cards (top + bottom, or a one-piece alone) | `findOutfitBtn` click handler, `renderOutfits()` |
| Wardrobe picker | Popup to pick a top/bottom from your wardrobe | `openWardrobeSelector()` |
| Try-On | Fills the Top/Bottom slots, sends your photo + the clothes' ids to the server, shows the result | `selectTryonItem()`, `clearTryonSelection()`, `checkTryonReadiness()`, `runButton` click handler |
| Start-up | Loads your saved wardrobe from the server | `window.onload` |

**One wardrobe item on the page:**
```js
{ id: "12", imageUrl: "https://res.cloudinary.com/...", metadata: { category, type, color, pattern, style } }
```
Made from the server's reply by `toWardrobeItem()`.

---

## 5. The flows (step by step)

**Signing up / logging in** (`index.html`)
1. You enter a username + password → `POST /api/auth/register` (or `/login`).
2. `routes/auth.js` hashes/checks the password and saves/finds the user via `models/User.js`.
3. The server replies with a **token**. The browser saves it in `localStorage` and opens `wardrobe.html`.

**Opening the app** (`wardrobe.html`)
1. No token in `localStorage`? You're sent to `index.html`.
2. `GET /api/wardrobe` loads your saved clothes into `wardrobe[]` and shows them.
3. If the server says your token is invalid or expired (401), you're logged out automatically.

**Adding clothes** (My Wardrobe)
1. You pick photos. Each one shows with a spinner under "Processing...".
2. `saveToWardrobe()` → `POST /api/wardrobe` with the photo + your token.
3. On the server, `middleware/auth.js` checks the token. Then, at the same time, `services/cloudinary.js` stores the photo and `services/gemini.js` tags it.
4. `models/ClothingItem.js` saves the link + tags under your user id, and the saved item comes back to the page.
5. If tagging fails, it's still saved as "Uncategorized" and you see a warning.

**Removing clothes** (My Wardrobe)
- Hover → ✕ → it turns red "Delete?" → click again within 3 seconds → `DELETE /api/wardrobe/:id` → removed from the database and its photo deleted from Cloudinary.

**Getting outfits** (Stylist)
1. You send only the occasion + how many outfits → `POST /api/ai/stylist`.
2. The server reads **your** saved clothes' tags from the database and asks Gemini (`suggestOutfits()`).
3. The server **checks Gemini's answer**: it keeps only outfits that use your real items, either a top/outerwear + a bottom, or a one-piece alone.
4. Outfit cards appear. **Try On This Outfit** fills in the Try-On page.

**Trying on** (Virtual Try-On)
1. Your photo is read once when you pick it (never saved). The clothes come from your wardrobe.
2. `POST /api/ai/tryon` with your photo + the clothes' **ids**.
3. The server checks the items are yours, downloads their photos from Cloudinary (`downloadImage()`), and asks Gemini (`tryOn()`) → generated image.

---

## 6. Server routes

| Route | Login needed? | Does | Status |
|---|---|---|---|
| `POST /api/auth/register` | no | Creates a user, returns a token | ✅ |
| `POST /api/auth/login` | no | Checks the password, returns a token | ✅ |
| `GET /api/wardrobe` | yes | Lists your saved clothes | ✅ |
| `POST /api/wardrobe` | yes | Saves one photo: Cloudinary + Gemini tags + database | ✅ |
| `DELETE /api/wardrobe/:id` | yes | Removes one of your items + its photo | ✅ |
| `POST /api/ai/stylist` | yes | `{ occasion, count }` → checked outfits from your wardrobe | ✅ |
| `POST /api/ai/tryon` | yes | `{ person, topId, bottomId? }` → generated image | ✅ |

**Error replies:** `400` = your request is missing something or wrong login. `401` = no or bad login token. `404` = that item isn't in your wardrobe. `502` = an outside service (Gemini/Cloudinary) refused, and the message says why. `500` = something broke on our server.

**How login works (JWT):** login returns a signed token, and the browser saves it in `localStorage`. Protected requests send it in the `x-auth-token` header. `middleware/auth.js` checks it and sets `req.user.id`, so routes know who's asking. Tokens expire after 7 days. The AI routes need login too, so strangers can't spend your Gemini credits.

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
| 4 | Connect `wardrobe.html`: login required, wardrobe loads from + saves to the server | ✅ |
| 5 | Stylist + Try-On look up your clothes on the server, one-pieces in the Stylist, checking AI answers, removing items, picker size, safe AI text | ✅ |
| 6 | Polish + deploy online | ⏳ |
