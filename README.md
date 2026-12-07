# fYtchk — "Get Dressed Not Stressed"

AI wardrobe assistant built for DevJams (Sep 2025). Upload photos of your clothes, let Gemini tag them, ask it to style outfits for an occasion, then virtually try them on.

**How it all fits together → [architecture.md](architecture.md)**

## Features
| Page | What it does |
|---|---|
| **My Wardrobe** | Upload clothing photos → auto-tagged (category, type, color, pattern, style) and grouped |
| **Stylist** | Describe an occasion, pick 1–6 outfits → AI picks top + bottom with a reason |
| **Virtual Try-On** | Your photo + top/bottom (or one-piece) → generated image of you wearing it |

## Run it
**1. Start the server** (one-time setup first):
```
cd server
npm install
cp .env.example .env     # then fill in the values
node index.js            # → Server is running on http://localhost:5000
```
No database setup needed: the server creates its SQLite database (`server/data/fytchk.db`) on first start.

**2. Open the app:** open `index.html` (to log in) or `wardrobe.html` with VS Code Live Server (port 5501), with the server still running.

## Known gaps (being fixed — see roadmap in architecture.md)
- The wardrobe is kept in browser memory only, so a refresh loses it.
- Login works against the server, but `wardrobe.html` doesn't use it yet.
