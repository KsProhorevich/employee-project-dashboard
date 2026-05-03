# Employee & Project Dashboard

A browser-only management dashboard for employees, projects, capacity assignments, vacations, and monthly financial projections. Data is stored per calendar month (snapshot) in **localStorage** under the key `monthlyData`.

## Features

- Monthly snapshots (`YYYY-M`): independent data per month/year
- Projects and Employees tables with sorting, filtering, and filter chips
- CRUD for projects and employees, inline edit for employee position and salary
- Assignment pop-up (capacity 0–1.5, fit 0–1) with viewport-aware positioning and scroll/resize updates
- Vacation calendar with working-days math and formatted vacation ranges
- Seed Data: clone another month into the current one (vacations cleared on seed)
- Financials: effective capacity (`capacity × fit × vacationCoefficient`), revenue, cost (`salary × max(0.5, capacity)`), bench at `0.5 × salary`, project and portfolio totals

## Tech stack

- Vanilla **HTML**, **CSS**, and **JavaScript** (no React/Vue/jQuery/npm required)

## How to run locally

Open `index.html` in a modern browser (Chrome, Edge, Firefox), or serve the folder with any static HTTP server.

Example with Python:

```bash
python -m http.server 8080
```

Then visit `http://localhost:8080`.

## Persistence

If nothing is saved yet, sample data from `data.js` is written to localStorage automatically. Clearing site data resets the app to that sample on next load.

## Implementation notes

- A second overlay (`modal-front`) is used for the unassign confirmation so the main detail dialogs stay open underneath.
- Employee name fields validate with Unicode letters (`\p{L}`) so Cyrillic Latin names both work where supported.
