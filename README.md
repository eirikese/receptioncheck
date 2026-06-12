# Cell Reception GPS Logger PWA

A self-contained Progressive Web App for logging cell reception quality over time with GPS position.

This repo is ready to publish directly on GitHub Pages.

## Live GitHub Pages setup

### Option A: User site

Create a repo named:

```text
YOUR_GITHUB_USERNAME.github.io
```

Upload these files to the repo root. GitHub Pages will serve the app at:

```text
https://YOUR_GITHUB_USERNAME.github.io/
```

### Option B: Project site

Create any repo name, for example:

```text
cell-reception-gps-logger
```

Upload these files to the repo root. In GitHub:

1. Open the repo.
2. Go to **Settings**.
3. Go to **Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch **main** and folder **/** root.
6. Save.

Your app will be served at:

```text
https://YOUR_GITHUB_USERNAME.github.io/cell-reception-gps-logger/
```

The app uses only relative paths, so it works as either a user site or a project site.

## Phone installation

Open the GitHub Pages URL on your phone, then use:

- Android Chrome: **Install app** or **Add to Home screen**
- iPhone Safari: **Share** → **Add to Home Screen**

## What it logs

- Timestamp
- Latitude and longitude
- GPS accuracy
- Altitude, speed, and heading where available
- Manual reception score from 0 to 5
- Carrier / SIM text field
- Radio type selected by you
- Notes
- Limited browser-exposed network metadata where available:
  - effective connection type
  - downlink estimate
  - RTT estimate
  - saveData

## Important browser limitation

Normal browser PWAs do not expose true cellular radio engineering values such as:

- RSRP
- RSRQ
- RSSI
- SINR
- band
- PCI
- EARFCN / NR-ARFCN
- serving tower ID

For fully automatic cellular signal logging, you need a native Android app, rooted/diagnostic access, modem AT commands, or external hardware.

This PWA is still useful for walk tests and drive tests because it records GPS tracks with manual reception scores and coarse browser network estimates.

## Exports

The app exports:

- CSV for spreadsheets
- JSON for backup/import
- GeoJSON for mapping tools such as QGIS, Kepler.gl, or custom map apps

## Local testing

Geolocation requires HTTPS or localhost.

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

On a phone, deploy to GitHub Pages first or use an HTTPS tunnel.
