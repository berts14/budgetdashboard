# Budget Calculator (Local-first Next.js)

Local budgeting dashboard that runs on port 3003 and binds to `0.0.0.0` so you can open it from your phone on the same Wi‑Fi. Features:
- CSV import with auto-categorization (keywords in `CATEGORY_KEYWORDS`).
- Budget limits with progress bars.
- Recent activity + full transaction table.
- Plaid-ready CTA; actual bank connectivity would require server credentials (not included).
- Data persists in `localStorage`; nothing leaves the device.

## Quick start
```bash
npm install
npm run dev           # binds 0.0.0.0:3003
```
Visit `http://localhost:3003` on the host, or `http://<your-ip>:3003` from your phone.

## Importing transactions
Export a CSV from your bank with columns: `date,description,amount`. Drag the file into the CSV card. Positive amounts are treated as income; negative as expenses.

## Tweaking categories
Edit `CATEGORY_KEYWORDS` in `app/page.tsx` to suit your bank feed. Update budget limits inline on the Budgets card.

## Landing page
`/l` is a lightweight landing page that links to `/`.

## One-click start (Windows)
- Double-click `start-dev.bat` in this folder. It installs dependencies if missing, then opens a terminal running `npm run dev` on port 3003 (bound to `0.0.0.0` for phone access).
