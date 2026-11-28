#!/usr/bin/env python3
"""
Exemple minimal de collecteur externe en lecture seule (licence MIT).

Ce script génère un fichier JSON 100 % fictif conforme à data/nodes.schema.json
pour illustrer le fonctionnement du mode « live » sans modifier le moteur 3D.
Adaptez-le en lecture seule à vos propres API (Proxmox, Docker, Prometheus, etc.)
en prenant soin de ne jamais exposer de secrets ou d'identifiants dans le JSON.
"""

import argparse
import datetime
import json
import random
from pathlib import Path


def build_sample_payload() -> dict:
    """Produit une topologie fictive valide selon data/nodes.schema.json."""
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    return {
        "$schema": "./nodes.schema.json",
        "schemaVersion": "1.0.0",
        "meta": {
            "title": "Observatoire Homelab — Collecteur Exemple",
            "subtitle": "Généré en lecture seule avec des métriques fictives",
            "generatedAt": now_iso,
            "source": "live",
        },
        "hypervisors": [
            {
                "id": "hypervisor-01",
                "name": "hypervisor-01",
                "sectorLabel": "Secteur Alpha",
                "role": "Hyperviseur principal (exemple)",
                "address": "198.51.100.10",
                "status": "online",
                "position": [-58, 0, 0],
                "appearance": {
                    "color": "#f59e0b",
                    "accentColor": "#fef08a",
                    "radius": 6.0,
                    "surface": "star",
                },
                "metrics": {
                    "cpuPercent": random.randint(15, 45),
                    "ramPercent": random.randint(40, 65),
                    "storagePercent": 42,
                    "uptimeDays": 48,
                },
                "tags": ["compute"],
            },
            {
                "id": "hypervisor-02",
                "name": "hypervisor-02",
                "sectorLabel": "Secteur Beta",
                "role": "Hyperviseur secondaire (exemple)",
                "address": "203.0.113.10",
                "status": "online",
                "position": [68, 8, -24],
                "appearance": {
                    "color": "#38bdf8",
                    "accentColor": "#e0f2fe",
                    "radius": 5.2,
                    "surface": "star",
                },
                "metrics": {
                    "cpuPercent": random.randint(10, 35),
                    "ramPercent": random.randint(35, 55),
                    "storagePercent": 63,
                    "uptimeDays": 62,
                },
                "tags": ["storage"],
            },
        ],
        "nodes": [
            {
                "id": "vm-proxy",
                "name": "vm-proxy",
                "type": "router",
                "hypervisorId": "hypervisor-01",
                "role": "Passerelle inverse (exemple)",
                "address": "198.51.100.20",
                "status": "online",
                "orbit": {"radius": 16, "speed": 0.28, "inclinationDeg": 3, "phaseDeg": 25},
                "appearance": {"color": "#3b82f6", "accentColor": "#93c5fd", "radius": 2.1, "surface": "ice_giant"},
                "metrics": {"cpuPercent": random.randint(8, 22), "ramPercent": 32, "storagePercent": 24, "uptimeDays": 48},
                "containers": [
                    {"id": "ct-reverse-proxy", "name": "reverse-proxy", "image": "caddy:2-alpine", "status": "running", "color": "#38bdf8"}
                ],
                "scripts": [
                    {"id": "job-cert-renew", "name": "renew-tls.sh", "schedule": "0 3 * * *", "status": "ok", "color": "#fbbf24"}
                ],
            },
            {
                "id": "vm-apps",
                "name": "vm-apps",
                "type": "vm",
                "hypervisorId": "hypervisor-01",
                "role": "Hôte applicatif (exemple)",
                "address": "198.51.100.30",
                "status": "online",
                "orbit": {"radius": 27, "speed": 0.19, "inclinationDeg": -4, "phaseDeg": 145},
                "appearance": {"color": "#10b981", "accentColor": "#6ee7b7", "radius": 2.6, "surface": "terrestrial"},
                "metrics": {"cpuPercent": random.randint(25, 65), "ramPercent": 68, "storagePercent": 51, "uptimeDays": 31},
                "containers": [
                    {"id": "ct-wiki", "name": "docs-wiki", "image": "wiki:stable", "status": "running", "color": "#34d399"},
                    {"id": "ct-git", "name": "git-forge", "image": "forgejo:latest", "status": "running", "color": "#60a5fa"},
                ],
                "scripts": [
                    {"id": "job-db-dump", "name": "db-snapshot.sh", "schedule": "30 2 * * *", "status": "ok", "color": "#fbbf24"}
                ],
            },
            {
                "id": "nas-01",
                "name": "nas-01",
                "type": "nas",
                "hypervisorId": "hypervisor-02",
                "role": "Stockage partagé (exemple)",
                "address": "203.0.113.20",
                "status": "online",
                "orbit": {"radius": 18, "speed": 0.22, "inclinationDeg": 2, "phaseDeg": 60},
                "appearance": {"color": "#f97316", "accentColor": "#fed7aa", "radius": 3.1, "surface": "gas_giant", "rings": True},
                "metrics": {"cpuPercent": random.randint(10, 28), "ramPercent": 58, "storagePercent": 64, "uptimeDays": 62},
                "containers": [
                    {"id": "ct-sync", "name": "file-sync", "image": "syncthing:latest", "status": "running", "color": "#fb923c"}
                ],
                "scripts": [
                    {"id": "job-scrub", "name": "pool-scrub.sh", "schedule": "0 4 * * 0", "status": "ok", "color": "#fbbf24"}
                ],
            },
        ],
        "links": [
            {"from": "vm-proxy", "to": "vm-apps", "label": "HTTPS interne", "protocol": "HTTPS", "bandwidthMbps": 420, "color": "#38bdf8", "bidirectional": True},
            {"from": "vm-apps", "to": "nas-01", "label": "Montage NFS", "protocol": "NFSv4", "bandwidthMbps": 850, "color": "#fb923c", "bidirectional": True},
            {"from": "hypervisor-01", "to": "hypervisor-02", "label": "Lien dorsal", "protocol": "10GbE", "bandwidthMbps": 2400, "color": "#34d399", "bidirectional": True},
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Génère un JSON d'infrastructure fictif conforme à data/nodes.schema.json."
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=None,
        help="Chemin du fichier JSON de sortie (si omis, affiche sur la sortie standard).",
    )
    args = parser.parse_args()

    payload = build_sample_payload()
    serialized = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"

    if args.output is None:
        print(serialized, end="")
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized, encoding="utf-8")


if __name__ == "__main__":
    main()
