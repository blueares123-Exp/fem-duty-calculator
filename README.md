# FEM Duty Calculator

An offline web app (PWA) that ports `FEM Calculator - 14082026.xlsx`.

| File | Purpose |
|---|---|
| `index.html` | The app (UI) |
| `fem.js` | Calculation engine, the same formulas as the spreadsheet |
| `sw.js` | Service worker that caches everything for offline use |
| `manifest.webmanifest`, `icons/` | Make the app installable ("Add to Home screen") |
| `fem-reference.jpg` | Load-spectrum chart from the spreadsheet |

## Formulas
- tm = 2 · H · N · T / (60 · v)  (h/day), as in the sheet
- K = ∛(Σ βᵢ³ · tᵢ), the FEM 9.511 cubic mean, where βᵢ = loadᵢ / SWL and tᵢ = share of operating time (Σ tᵢ = 100 %).
  The dead-load term is not included.
- Load spectrum from ROUND(K,2), as in the sheet: ≤0.50 Light, ≤0.63 Medium, ≤0.80 Heavy, ≤1.00 Very heavy
- FEM duty from the spectrum and tm bands, 1Bm to 5m (FEM 9.511):

| Spectrum | 1Bm | 1Am | 2m | 3m | 4m | 5m |
|---|---|---|---|---|---|---|
| Light | < 2 | 2–4 | 4–8 | 8–16 | ≥ 16 | — |
| Medium | < 1 | 1–2 | 2–4 | 4–8 | 8–16 | ≥ 16 |
| Heavy | < 0.5 | 0.5–1 | 1–2 | 2–4 | 4–8 | 8–16 (≥ 16 beyond the table) |
| Very heavy | < 0.25 | 0.25–0.5 | 0.5–1 | 1–2 | 2–4 | 4–8 (≥ 8 beyond the table) |

## Publish on GitHub Pages
1. Create a GitHub repository, for example `fem-duty-calculator`.
2. Upload the **contents** of this `app` folder to the repository root.
3. Go to Settings → Pages → Source: "Deploy from a branch" → `main` / `(root)` → Save.
4. After about a minute the app is live at `https://<your-user>.github.io/fem-duty-calculator/`.

## Install on a device
- **Android (Chrome):** open the link, then tap **Install app** (or menu ⋮ → Install app / Add to Home screen).
- **iPhone/iPad (Safari):** Share → **Add to Home Screen**.
- **Windows/Mac (Chrome/Edge):** use the install icon in the address bar.

Open the app once while online. After that it runs with no internet.

## Updating
After changing any file, raise `VERSION` in `sw.js` (for example `fem-duty-v3`) and push.
Installed copies download the update the next time they open while online, and show it from the following launch.

## Without hosting
`index.html` also works when opened straight from the folder (double-click, or copy the folder to a device).
The install/offline cache needs https, so it is only active on the hosted version.
