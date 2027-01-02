> [🇫🇷 **Version française**](README.md) | 🇬🇧 **English**

# 3D Homelab Observatory & Sector Map V2 (100% Dynamic Skeleton)

A **lightweight, offline (zero CDN), 100% JSON-driven, pure MIT-licensed** community skeleton to visualize your homelab as 3D solar systems and an astrometric sector map.

> **Built with AI assistance** · **MIT License** · **Local Three.js `0.169.0` bundled**

---

## Project Philosophy

This project started from a simple idea: take a classic 2D inventory of virtual machines and containers and gradually turn it into an **interactive 3D observatory** where:
- **1 hypervisor = 1 sun** (and *N* hypervisors = *N* solar systems, with no hard-coded limit);
- **each VM, LXC, NAS, router, or workstation = 1 planet** orbiting its hypervisor;
- **each container or scheduled script = 1 satellite** orbiting its node;
- **network traffic = animated light streams** connecting nodes, including across sectors.

No infrastructure data is hard-coded in the JavaScript: **everything is described in two JSON files** (`data/config.json` and `data/nodes.json`).

---

## Quick Start (Zero Build, Zero Internet)

### Recommended Method (1-Command Local HTTP Server)
Open a terminal in this folder and run:

```bash
python3 -m http.server 8000
```

Using `--bind 127.0.0.1` is recommended to keep the server listening only on your machine:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows:

```bat
py -3 -m http.server 8000 --bind 127.0.0.1
```

If `py` is not recognized, try `python -m http.server 8000 --bind 127.0.0.1`.

Then open in your browser:
- **3D Homelab Observatory:** `http://localhost:8000/` (`index.html`)
- **Sector Map V2:** `http://localhost:8000/carte-sectorielle.html`

### Opening Directly via `file://`
Modern browsers (Firefox, Chrome, Edge) block local ES JavaScript modules and `fetch()` over `file://` by default (CORS policy).
- If you open `index.html` directly via `file://`, a helper banner appears with the `python3 -m http.server 8000` command.
- Once running locally, the **"Importer JSON…"** button also lets you load and test any `nodes.json` file from your computer on the fly.

---

## 100% Dynamic Architecture

```text
homelab-observatory-skeleton/
├── index.html                   # 3D Homelab Observatory
├── carte-sectorielle.html       # Sector Map V2 (multi-sector view)
├── data/
│   ├── config.json              # Theme, scales, speeds, demo/live mode, plugins
│   ├── nodes.json               # 100% fictional demo dataset (2 hypervisors)
│   ├── nodes.schema.json        # Official JSON schema + validation on load
│   └── live-sample.json         # Sample feed for live mode
├── js/                          # 3D engine, MIT procedural textures, validator, plugins
├── css/observatory.css          # HUD interface driven by CSS variables
├── vendor/three/                # Local Three.js 0.169.0 (MIT, zero CDN)
├── plugins/                     # Allowlisted local extensions
├── collectors/                  # Read-only external collector example
└── docs/media/                  # Folder reserved for sanitized screenshots/video
```

### 1. Customize the Display (`data/config.json`)
`config.json` controls:
- `theme`: space color palette, status colors (`online`, `degraded`, `offline`, `maintenance`), and node-type colors;
- `scales` and `orbital`: spacing between solar systems, default radii, orbital speeds;
- `display` and `camera`: default visibility for orbits, labels, links, satellites, and starfield;
- `dataSource`: active mode (`"demo"` or `"live"`), demo file path, live endpoint, refresh interval;
- `plugins`: **allowlist** of permitted local plugins under `plugins/`;
- `app.storagePrefix`: neutral `observatory_` prefix used only to store your local preferences (`localStorage`).

### 2. Describe Your Infrastructure (`data/nodes.json`)
`nodes.json` has four main sections:
- `meta`: title, subtitle, generation timestamp, and source (`demo`, `live`, `custom`);
- `hypervisors`: an array of hypervisors (add 1, 2, 5, or 12: each hypervisor automatically creates its own solar system; if `position` is omitted, the engine arranges them in a circle automatically);
- `nodes`: your VMs, LXCs, NAS devices, routers, or workstations linked to a `hypervisorId`, with their `containers`, `scripts`, `metrics`, and `appearance`;
- `links`: animated network links between nodes or across hypervisors.

**Automatic validation:** on load, the UI validates `nodes.json` against `data/nodes.schema.json`. If a field is misspelled, missing, or references a non-existent `hypervisorId`, a clear panel lists the exact fields to fix.

**Optional textures and models:** by default, all planets and stars use **100% MIT procedural Canvas textures** (`appearance.surface`: `star`, `gas_giant`, `ice_giant`, `terrestrial`, `oceanic`, `rocky`, `desert`, `lunar`). You can optionally specify in `nodes.json`:
- `appearance.texture`: local relative path to your own image texture;
- `appearance.model`: local relative path to your own `.glb` model.

**Minimal example:** the file below (1 hypervisor, 2 nodes, 1 link; RFC 5737 documentation IP addresses only) conforms to `data/nodes.schema.json`. You can save it in place of `data/nodes.json`, or test it with the **"Importer JSON…"** button.

```json
{
  "$schema": "./nodes.schema.json",
  "schemaVersion": "1.0.0",
  "meta": {
    "title": "My Observatory",
    "subtitle": "Minimal example — fictional data",
    "generatedAt": "2026-11-28T19:00:00Z",
    "source": "custom"
  },
  "hypervisors": [
    {
      "id": "hypervisor-01",
      "name": "hypervisor-01",
      "sectorLabel": "Primary Sector",
      "role": "Compute Hypervisor",
      "address": "198.51.100.10",
      "status": "online",
      "appearance": {
        "color": "#f59e0b",
        "accentColor": "#fef08a",
        "radius": 6.0,
        "surface": "star"
      }
    }
  ],
  "nodes": [
    {
      "id": "vm-apps",
      "name": "vm-apps",
      "type": "vm",
      "hypervisorId": "hypervisor-01",
      "role": "Application Host",
      "address": "198.51.100.30",
      "status": "online",
      "appearance": {
        "color": "#10b981",
        "accentColor": "#6ee7b7",
        "radius": 2.4,
        "surface": "terrestrial"
      },
      "metrics": {
        "cpuPercent": 35,
        "ramPercent": 60,
        "storagePercent": 40,
        "uptimeDays": 12
      },
      "containers": [
        {
          "id": "ct-wiki",
          "name": "docs-wiki",
          "image": "wiki:stable",
          "status": "running",
          "color": "#34d399"
        }
      ],
      "scripts": [
        {
          "id": "job-backup",
          "name": "backup.sh",
          "schedule": "0 3 * * *",
          "status": "ok",
          "color": "#fbbf24"
        }
      ]
    },
    {
      "id": "nas-01",
      "name": "nas-01",
      "type": "nas",
      "hypervisorId": "hypervisor-01",
      "role": "Shared Storage",
      "address": "198.51.100.40",
      "status": "online",
      "appearance": {
        "color": "#f97316",
        "accentColor": "#fed7aa",
        "radius": 3.0,
        "surface": "gas_giant",
        "rings": true
      }
    }
  ],
  "links": [
    {
      "from": "vm-apps",
      "to": "nas-01",
      "label": "NFS Storage",
      "protocol": "NFSv4",
      "bandwidthMbps": 800,
      "color": "#fb923c",
      "bidirectional": true
    }
  ]
}
```

### 3. Switch to `live` Mode (`collectors/`)
The 3D engine never connects directly to your machines: it simply reads a JSON file produced by a read-only external collector.
1. Test the included fictional example:
   ```bash
   python3 collectors/example-collector.py --output data/live-sample.json
   ```
2. Click **Live** at the top of the interface (or set `"mode": "live"` in `data/config.json`).
3. See [collectors/README.md](./collectors/README.md) to hook up your own read-only script.

### 4. Add a Local Plugin (`plugins/`)
Create a `./plugins/my-object.plugin.js` file, then add its path to the `plugins` array in `data/config.json`.
A complete ready-to-use example (`plugins/example-beacon.plugin.js`) and its documentation are provided in [plugins/README.md](./plugins/README.md).
For security, the loader only accepts local paths under `./plugins/*.js` listed in `config.json` (no `eval`, no `new Function`, no remote URLs).

---

## Troubleshooting

| Symptom | What to do |
| :--- | :--- |
| Blank page, or **"Ouverture directe en file:// …"** banner | You opened the file by double-clicking it. Start the local server (see **Quick Start** above) and open `http://127.0.0.1:8000/`. Panel buttons: **Charger un fichier nodes.json local** or **Réessayer**. |
| **"Impossible de charger data/config.json"** panel | The server was not started from the **right** folder (the one containing `index.html` and `data/`). |
| **"Fichier d'infrastructure invalide"** or **"Fichier JSON local invalide"** panel | The JSON is malformed or fails schema validation. The panel lists each field (`path — message`). Compare with `data/nodes.schema.json`, fix it, then click **Réessayer** / re-import. Quick check: `python3 -m json.tool data/nodes.json`. |
| **Live** mode changes nothing, or metrics stay frozen | Check `dataSource.liveEndpoint` and re-run `python3 collectors/example-collector.py --output data/live-sample.json`. Refresh follows `liveRefreshSeconds`. |
| A plugin does not appear | It must live in `plugins/`, end with `.js`, and be **explicitly listed** in the `plugins` array in `config.json`. Otherwise it is rejected (see **© Crédits**). |
| Nothing displays and no clear banner appears | Open the browser developer tools with **F12**, **Console** tab. Errors appear in red. A hard reload (Ctrl+Shift+R) sometimes helps after editing a file. |

---

## Add-on: 3D map of incoming attacks

The [`carte-attaques-3d/`](./carte-attaques-3d/) folder contains a 3D world map of incoming attacks (globe and 45° tilted map, hexagonal shield, comets) in a single HTML file. It starts in demo mode with fictional data and can read your own JSON files, including your CrowdSec alerts. Its [README](./carte-attaques-3d/README.md) (in French) explains everything.

---

## How Far I Took It

> *"Your imagination is the only limit. Here is what I built with it: spaceships, a comet, portals, a sector map… These elements were removed from the public skeleton to respect copyrights (Stargate/MGM fan art, third-party models) and my privacy. Feel free to create or source your own for private use while respecting their licenses."*

*Reserved folder in [`docs/media/`](./docs/media/) for adding screenshots or a short video previously scrubbed of any IP address, hostname, or private trace:*

![3D Observatory Preview](./docs/media/observatoire-apercu.png)
![Sector Map Preview](./docs/media/carte-sectorielle-apercu.png)

---

## A Clean Foundation — Your Turn

This skeleton was made public for one simple reason: to provide a **clean starting point** that anyone can pick up without unpleasant surprises.

It is licensed under MIT. It bundles no models, textures, or fonts with questionable licenses: planets are generated procedurally in code, and Three.js is bundled locally, also under MIT. It contains no private data. Nothing about your infrastructure is hard-coded: everything goes through JSON and a schema that clearly states what is accepted.

From here, **anyone can do just as well, or better** — with AI, or completely by hand. There is no magic trick. The code is split into small, readable files (`js/`, `plugins/`, `collectors/`). You can read it, copy it, edit it, reload it, and see the result right away.

If you use AI to help: stay in the driver's seat. Ask it to read and propose first, and only make changes after your go-ahead. Review what it writes, test in the browser, and move in small steps. Keep a backup copy **outside** the repository before making changes (`../bak/`, as explained in [GUIDE_IA.md](./GUIDE_IA.md)). Never give it a password, token, real IP address, raw log, or a folder containing your private sources.

If you work without AI: you have the exact same starting point. Files are short, names are explicit, and the validator tells you which field to fix. You don't have to rewrite everything to add a machine, a link, or a color.

The included demo is just an example. The ships, portals, and scenery from the original personal version were left out to respect copyrights and privacy. Invent your own, for private use and in line with their licenses.

Your imagination is the limit.

---

## Support & Customizing with AI

I am not a programmer: I designed and assembled this project by guiding AIs. **I therefore do not provide individual support** (network troubleshooting, adapting to specific environments, or custom feature requests).

The skeleton is intentionally split into small, clean, documented modules so you can easily customize it with your own AIs / coding assistants. Before you start, read the practical guide in [GUIDE_IA.md](./GUIDE_IA.md).

---

## Checklist Before Publishing a Fork / Public Repository

If you customize this project and decide to publish it:
1. Check that no private data (LAN IPs, private domains, passwords, API tokens, personal paths) appears anywhere in your files.
2. **Recommended secrets audit:** run [`gitleaks`](https://github.com/gitleaks/gitleaks) (`gitleaks dir .`, or the older still-accepted command `gitleaks detect --no-git --source .`) or [`trufflehog`](https://github.com/trufflesecurity/trufflehog) (`trufflehog filesystem .`) before publishing — these scanners usefully complement manual checks and are not bundled in this repository.
3. Check [CREDITS.md](./CREDITS.md) and verify the licenses of any asset you add.