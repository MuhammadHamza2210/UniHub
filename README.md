# UniHub BUKC

HCI Lab semester project (SEL-320, BS CS-6B, Bahria University Karachi Campus).
Team: Muhammad Hamza (02-134241-027), Abdullah (02-134241-096), Rahoul Kumar (02-134241-021).

UniHub is an accessible campus portal. Students use it to find events, register in one tap, show a QR ticket and find their way around campus, including step-free routes. Organisers create events and check people in. Student Affairs reviews events before they are published.

## Run it

Requirements: Node.js 22 or newer (tested on Node 24.17, Windows 11).

The easiest way is to double-click **`Start-UniHub.bat`** in this folder. It installs packages the first time, starts the server and opens the browser.

Or, in a terminal opened in this folder:

```
npm run setup      # first time only: installs everything
npm start          # builds the website and serves it
```

Open http://localhost:4000. Press Ctrl+C in the terminal to stop.

Other commands, run from this folder or from `app/`:

| Command | What it does |
|---|---|
| `npm run dev` | Development mode with live reload at http://localhost:5173 |
| `npm run reset` | Restores the demo data (stop the server first) |

### Demo accounts (password `demo1234`)

| Email | Role | Lands on |
|---|---|---|
| student@bukc.demo | Student (Ayesha Khan) | Home, with 2 tickets, 1 waitlist place, 1 past event to rate |
| organiser@bukc.demo | Organiser (Computer Science Society) | Organiser dashboard |
| admin@bukc.demo | Admin (Student Affairs) | Event review and usability results |

The sign-in page has one-click buttons that fill in these accounts.

## What is in it

**First-time visitors**
- A landing page at `/` (and always at `/welcome`) that explains what UniHub is, shows a live board of real upcoming events, walks through the four steps (find, register, show QR, find your way) on an animated phone, explains the benefits for each role, and lets visitors try the display settings
- A 3D model of the campus, built from the same data as the campus map. It turns slowly, can be dragged, shows a step-free route from the Main Gate to Academic Block A, and has lit windows in dark mode. It has a Pause button and stays still with Reduce motion.
- One-click demo buttons that open the sign-in page with a demo account filled in (`/login?demo=student|organiser|admin`)
- A short guided tour that starts the first time someone signs in. It can be replayed from the Help (?) button or the Profile page. It never starts during a usability-lab session.

**Students**
- A home page laid out like a departure board, showing the next events, your next ticket and announcements
- Event search with filters for type, department, date and free seats
- One-tap registration, an automatic waitlist, and cancel with undo
- QR tickets
- A campus map with room search, turn-by-turn directions and a step-free route option. It warns you when a room cannot be reached without stairs.
- Notifications, for example when you move from the waitlist to a confirmed seat
- Event ratings after attending

**Organisers**
- Create and edit events with inline validation and a live preview
- Attendee lists with CSV export
- QR check-in using the camera, or by typing the ticket code

**Admin**
- Approve events or request changes
- Post announcements
- View usability results

**Accessibility (the Aa button on every screen)**
- 4 text sizes, light/dark/auto theme, high contrast, a dyslexia-friendly font (OpenDyslexic), reduce motion, and English or Urdu (right-to-left)
- All animations switch off with Reduce motion or the operating system's reduced-motion setting
- Settings are saved to your profile, so they follow you to other devices
- Keyboard navigation, a skip link, visible focus, screen-reader labels and 44 px touch targets

## Usability lab (for the evaluation chapter)

1. Open http://localhost:4000/lab, enter a participant code (P1, P2…) and tick consent.
2. The participant does 5 tasks. Each task finishes automatically when it is achieved. UniHub records time, clicks, errors (misclicks and error messages) and whether the participant gave up.
3. The participant fills in the 10-question SUS form.
4. Sign in as admin and open **Usability results** (`/lab/results`) to see the per-task table, the mean SUS score and a CSV download.

Test with at least 5 real students. Run `npm run reset` before the first real session so the results contain only real participants. Do not reset after you start collecting, because a reset deletes the results.

## Folder structure

```
proposal/   project proposal (.docx/.pdf) and the scripts that generate it
docs/       design spec (architecture, API contract, visual direction) and the 2026-12-14 frontend redesign notes
backup/     copy of the frontend source from before the 2026-12-14 redesign
app/
  client/   React 19 + Vite frontend (src/pages, src/components, src/lib, src/styles)
  server/   Node + Express 5 + built-in SQLite backend (src/routes, scripts/smoke.mjs)
```

The campus map in `app/client/src/data/campus.json` is a schematic sample layout. Replace the coordinates and names with the real BUKC plan if you have it.
