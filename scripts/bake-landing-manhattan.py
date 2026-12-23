#!/usr/bin/env python3
"""Bake Lower Manhattan shorelines for the signed-out landing map.

Fetches public borough and city polygons, simplifies them, and writes
lib/landing-manhattan-shore.ts. Rerun when the crop or simplification changes.
"""

from __future__ import annotations

import json
import math
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "lib" / "landing-manhattan-shore.ts"

WEST, EAST = -74.054, -73.948
SOUTH, NORTH = 40.698, 40.758
PAD = 0.0

MANHATTAN_URL = (
    "https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/"
    "NYC_Borough_Boundary/FeatureServer/0/query?where=BoroName%3D%27Manhattan%27"
    "&outFields=BoroName&outSR=4326&f=geojson"
)
BROOKLYN_URL = (
    "https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/"
    "NYC_Borough_Boundary/FeatureServer/0/query?where=BoroName%3D%27Brooklyn%27"
    "&outFields=BoroName&outSR=4326&f=geojson"
)
JC_URL = (
    "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
    "Places_CouSub_ConCity_SubMCD/MapServer/4/query?where=STATE%3D%2734%27%20AND%20"
    "BASENAME%3D%27Jersey%20City%27&outFields=BASENAME&outSR=4326&f=geojson"
)
HOBOKEN_URL = (
    "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
    "Places_CouSub_ConCity_SubMCD/MapServer/4/query?where=STATE%3D%2734%27%20AND%20"
    "BASENAME%3D%27Hoboken%27&outFields=BASENAME&outSR=4326&f=geojson"
)


def fetch(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=60) as response:
        return json.load(response)


def rings_of(geometry: dict) -> list[list[tuple[float, float]]]:
    kind = geometry["type"]
    coords = geometry["coordinates"]
    polygons = coords if kind == "MultiPolygon" else [coords]
    rings: list[list[tuple[float, float]]] = []
    for polygon in polygons:
        ring = [(float(lng), float(lat)) for lng, lat in polygon[0]]
        if ring[0] != ring[-1]:
            ring.append(ring[0])
        rings.append(ring)
    return rings


def bbox(ring: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    lngs = [p[0] for p in ring]
    lats = [p[1] for p in ring]
    return min(lngs), min(lats), max(lngs), max(lats)


def area(ring: list[tuple[float, float]]) -> float:
    total = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        total += x1 * y2 - x2 * y1
    return abs(total) / 2


def clip_edge(
    ring: list[tuple[float, float]],
    inside,
    intersect,
) -> list[tuple[float, float]]:
    if not ring:
        return []
    out: list[tuple[float, float]] = []
    prev = ring[-1]
    prev_in = inside(prev)
    for point in ring:
        curr_in = inside(point)
        if curr_in:
            if not prev_in:
                out.append(intersect(prev, point))
            out.append(point)
        elif prev_in:
            out.append(intersect(prev, point))
        prev, prev_in = point, curr_in
    if out and out[0] != out[-1]:
        out.append(out[0])
    return out


def clip_bbox(ring: list[tuple[float, float]]) -> list[tuple[float, float]]:
    west, east = WEST - PAD, EAST + PAD
    south, north = SOUTH - PAD, NORTH + PAD

    def clip(points, inside, intersect):
        return clip_edge(points, inside, intersect)

    ring = clip(
        ring,
        lambda p: p[0] >= west,
        lambda a, b: (west, a[1] + (b[1] - a[1]) * (west - a[0]) / (b[0] - a[0] or 1e-12)),
    )
    ring = clip(
        ring,
        lambda p: p[0] <= east,
        lambda a, b: (east, a[1] + (b[1] - a[1]) * (east - a[0]) / (b[0] - a[0] or 1e-12)),
    )
    ring = clip(
        ring,
        lambda p: p[1] >= south,
        lambda a, b: (a[0] + (b[0] - a[0]) * (south - a[1]) / (b[1] - a[1] or 1e-12), south),
    )
    ring = clip(
        ring,
        lambda p: p[1] <= north,
        lambda a, b: (a[0] + (b[0] - a[0]) * (north - a[1]) / (b[1] - a[1] or 1e-12), north),
    )
    return ring


def meters(a: tuple[float, float], b: tuple[float, float]) -> tuple[float, float]:
    lat = (a[1] + b[1]) / 2
    mx = (b[0] - a[0]) * 111_320 * math.cos(math.radians(lat))
    my = (b[1] - a[1]) * 110_540
    return mx, my


def perp_meters(point, start, end) -> float:
    vx, vy = meters(start, end)
    wx, wy = meters(start, point)
    length = math.hypot(vx, vy)
    if length < 1e-6:
        return math.hypot(wx, wy)
    return abs(vx * wy - vy * wx) / length


def simplify(ring: list[tuple[float, float]], tolerance: float) -> list[tuple[float, float]]:
    if len(ring) < 4:
        return ring
    closed = ring[0] == ring[-1]
    points = ring[:-1] if closed else ring[:]

    def rdp(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
        if len(pts) < 3:
            return pts
        start, end = pts[0], pts[-1]
        worst_i = 0
        worst = 0.0
        for i in range(1, len(pts) - 1):
            dist = perp_meters(pts[i], start, end)
            if dist > worst:
                worst = dist
                worst_i = i
        if worst <= tolerance:
            return [start, end]
        left = rdp(pts[: worst_i + 1])
        right = rdp(pts[worst_i:])
        return left[:-1] + right

    simplified = rdp(points + [points[0]])
    if simplified[0] != simplified[-1]:
        simplified.append(simplified[0])
    return simplified


def largest_ring(rings: list[list[tuple[float, float]]]) -> list[tuple[float, float]]:
    return max(rings, key=area)


def prepare(ring: list[tuple[float, float]], tolerance: float) -> list[tuple[float, float]]:
    clipped = clip_bbox(ring)
    if len(clipped) < 4:
        return []
    return simplify(clipped, tolerance)


def main() -> None:
    manhattan = rings_of(fetch(MANHATTAN_URL)["features"][0]["geometry"])
    brooklyn = rings_of(fetch(BROOKLYN_URL)["features"][0]["geometry"])
    jersey = rings_of(fetch(JC_URL)["features"][0]["geometry"])
    hoboken = rings_of(fetch(HOBOKEN_URL)["features"][0]["geometry"])

    island = prepare(largest_ring(manhattan), 10)
    governors = []
    for ring in manhattan:
        min_lng, min_lat, max_lng, max_lat = bbox(ring)
        if 40.68 < min_lat < 40.70 and -74.03 < min_lng < -74.01 and area(ring) > 1e-5:
            governors = prepare(ring, 10)
            break
    brooklyn_shore = prepare(largest_ring(brooklyn), 14)
    jersey_shore = prepare(largest_ring(jersey), 8)
    hoboken_shore = prepare(largest_ring(hoboken), 8)

    def emit(name: str, ring: list[tuple[float, float]]) -> str:
        lines = [f"export const {name}: readonly ShorePoint[] = ["]
        for lng, lat in ring:
            lines.append(f"  [{lat:.5f}, {lng:.5f}],")
        lines.append("]")
        return "\n".join(lines)

    chunks = [
        "// Generated by scripts/bake-landing-manhattan.py. Do not edit by hand.",
        "// Shorelines are simplified public borough and city polygons, cropped to Lower Manhattan.",
        "",
        "export type ShorePoint = readonly [lat: number, lng: number]",
        "",
        "export const MANHATTAN_BOUNDS = {",
        f"  west: {WEST},",
        f"  east: {EAST},",
        f"  south: {SOUTH},",
        f"  north: {NORTH},",
        "} as const",
        "",
        emit("MANHATTAN_ISLAND", island),
        "",
        emit("GOVERNORS_ISLAND", governors),
        "",
        emit("BROOKLYN_SHORE", brooklyn_shore),
        "",
        emit("JERSEY_CITY_SHORE", jersey_shore),
        "",
        emit("HOBOKEN_SHORE", hoboken_shore),
        "",
    ]
    OUT.write_text("\n".join(chunks) + "\n")
    print(
        f"wrote {OUT.relative_to(ROOT)} "
        f"island={len(island)} governors={len(governors)} "
        f"brooklyn={len(brooklyn_shore)} jersey={len(jersey_shore)} hoboken={len(hoboken_shore)}"
    )


if __name__ == "__main__":
    main()
