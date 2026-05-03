# Employee & Project Dashboard

Employee & Project Dashboard is a browser-based management application for tracking employees, projects, assignments, vacation availability, and monthly financial performance.

The application follows a **monthly snapshot architecture**, where each calendar period stores an independent copy of employees and projects in `localStorage`, allowing managers to plan, compare, and forecast staffing utilization across different months.

---

## Main Features

* Independent monthly snapshots stored under `monthlyData`
* Employees and Projects management (create, edit, delete)
* Flexible employee-to-project assignment system
* Capacity allocation from `0.0` to `1.5`
* Project fit coefficient support from `0.0` to `1.0`
* Vacation calendar with automatic working day recalculation
* Revenue, cost, bench payment, and estimated income projections
* Seed Data functionality for copying previous months into a new planning period
* Sorting, filtering, and quick navigation between Projects and Employees views
* Responsive popups and viewport-aware assignment dialogs
* Persistent browser storage without backend dependencies

---

## Financial Logic Implemented

The dashboard automatically calculates:

* **Effective Capacity** = `assignedCapacity × fit × vacationCoefficient`
* **Employee Cost** = `salary × max(0.5, assignedCapacity)`
* **Bench Cost** = `salary × 0.5`
* **Project Revenue** based on proportional effective capacity usage
* **Project Estimated Income** = `revenue - total employee costs`
* **Portfolio Total Estimated Income** including unassigned employee bench payments

---

## Tech Stack

* HTML5
* CSS3
* Vanilla JavaScript (ES6)
* Browser localStorage API

No external frameworks or libraries are used.

---

## Project Structure

```bash
employee-project-dashboard/
│
├── index.html
├── style.css
├── app.js
├── ui.js
├── calculations.js
├── storage.js
├── data.js
└── README.md
```

---

## Running the Application Locally

Running the Application Locally

Download the repository and open index.html in any modern browser.

No package installation or backend server is required.

## Data Persistence

All application data is automatically stored in browser `localStorage` under the key:

```bash
monthlyData
```

Stored structure:

```bash
{
  "YYYY-M": {
    employees: [],
    projects: []
  }
}
```

If no saved data exists, the application initializes with sample demo data from `data.js`.

---

## Deployment

The project is designed for static hosting and can be deployed directly to GitHub Pages.

---

## Special Implementation Notes

* Monthly periods are fully independent snapshots
* Vacation days are month-specific and cleared during Seed Data cloning
* Assignment popups automatically reposition on window scroll and resize
* Financial calculations update in real time after every modification
* No backend server is required
