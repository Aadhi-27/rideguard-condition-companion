import { useMemo, useState } from "react";
import { Crosshair, ExternalLink, MapPin, Minus, Plus, ShieldAlert } from "lucide-react";
import {
  buildOpenStreetMapUrl,
  formatCoordinates,
  type GpsConnectionStatus,
  type GpsErrorInfo,
  type GpsFix,
} from "@/lib/safety/location";

interface GpsMapProps {
  fix: GpsFix | null;
  trail: GpsFix[];
  status: GpsConnectionStatus;
  isLive: boolean;
  error: GpsErrorInfo | null;
  geofenceAnchor?: { latitude: number; longitude: number; radiusMeters: number } | null;
  geofenceBreached?: boolean;
  parkingAnchor?: {
    latitude: number;
    longitude: number;
    thresholdMeters?: number;
    alerted?: boolean;
  } | null;
  onRequestLocation?: () => void;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 13;
const MAX_ZOOM = 18;

function projectToWorldPixels(latitude: number, longitude: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, latitude));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((longitude + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function metersPerPixelAt(latitude: number, zoom: number): number {
  return (156543.03392 * Math.cos((latitude * Math.PI) / 180)) / Math.pow(2, zoom);
}

export function GpsMap({
  fix,
  trail,
  status,
  isLive,
  error,
  geofenceAnchor = null,
  geofenceBreached = false,
  parkingAnchor = null,
  onRequestLocation,
}: GpsMapProps) {
  const [zoom, setZoom] = useState(16);
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});

  const viewportWidth = 380;
  const viewportHeight = 280;

  const mapGeometry = useMemo(() => {
    if (!fix) return null;

    const centerWorld = projectToWorldPixels(fix.latitude, fix.longitude, zoom);
    const centerTileX = Math.floor(centerWorld.x / TILE_SIZE);
    const centerTileY = Math.floor(centerWorld.y / TILE_SIZE);
    const tileCount = Math.pow(2, zoom);

    const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const tx = ((centerTileX + dx) % tileCount + tileCount) % tileCount;
        const ty = centerTileY + dy;
        if (ty < 0 || ty >= tileCount) continue;
        const left = viewportWidth / 2 + (centerTileX + dx) * TILE_SIZE - centerWorld.x;
        const top = viewportHeight / 2 + ty * TILE_SIZE - centerWorld.y;
        const key = `${zoom}/${tx}/${ty}`;
        tiles.push({
          key,
          url: `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`,
          left,
          top,
        });
      }
    }

    const toView = (lat: number, lon: number) => {
      const world = projectToWorldPixels(lat, lon, zoom);
      return {
        x: viewportWidth / 2 + (world.x - centerWorld.x),
        y: viewportHeight / 2 + (world.y - centerWorld.y),
      };
    };

    const mpp = Math.max(0.01, metersPerPixelAt(fix.latitude, zoom));
    const accuracyRadiusPx = Math.min(120, Math.max(8, fix.accuracy / mpp));

    const trailPoints = trail
      .map((pt) => {
        const pos = toView(pt.latitude, pt.longitude);
        return `${pos.x.toFixed(1)},${pos.y.toFixed(1)}`;
      })
      .join(" ");

    const geofencePos = geofenceAnchor
      ? {
          ...toView(geofenceAnchor.latitude, geofenceAnchor.longitude),
          radiusPx: Math.min(180, Math.max(10, geofenceAnchor.radiusMeters / mpp)),
        }
      : null;

    const parkingPos = parkingAnchor
      ? {
          ...toView(parkingAnchor.latitude, parkingAnchor.longitude),
          radiusPx: Math.min(160, Math.max(8, (parkingAnchor.thresholdMeters ?? 50) / mpp)),
          alerted: parkingAnchor.alerted ?? false,
        }
      : null;

    const scaleMeters = zoom >= 17 ? 50 : zoom >= 15 ? 150 : 400;
    const scaleWidthPx = Math.min(110, Math.max(28, scaleMeters / mpp));

    return {
      tiles,
      accuracyRadiusPx,
      trailPoints,
      geofencePos,
      parkingPos,
      scaleMeters,
      scaleWidthPx,
    };
  }, [fix, geofenceAnchor, parkingAnchor, trail, zoom]);

  if (!fix || !mapGeometry) {
    return (
      <div
        data-testid="gps-map-empty"
        className="flex h-72 flex-col items-center justify-center gap-3 bg-muted/40 p-6 text-center"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm">
          {status === "error" || status === "unavailable" ? (
            <ShieldAlert className="h-6 w-6 text-destructive" aria-hidden="true" />
          ) : (
            <MapPin className="h-6 w-6 text-primary" aria-hidden="true" />
          )}
        </div>
        <div className="max-w-xs space-y-1">
          <p className="text-sm font-semibold text-foreground">
            {status === "unavailable"
              ? "Browser GPS unavailable"
              : status === "requesting"
                ? "Requesting browser location…"
                : status === "error"
                  ? "Location could not be retrieved"
                  : "GPS tracking is inactive"}
          </p>
          <p className="text-xs text-muted-foreground">
            {error?.message ??
              "Tap Start Tracking or Check GPS Once below to request permission from your browser. No simulated coordinates are shown."}
          </p>
        </div>
        {status !== "unavailable" && status !== "requesting" && onRequestLocation && (
          <button
            type="button"
            onClick={onRequestLocation}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90"
          >
            Allow &amp; Get Location
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-testid="gps-map-active" className="relative h-72 w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
      {/* OpenStreetMap Slippy Tile Layer (with clean fallback if offline) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      >
        <div
          className="relative mx-auto h-full w-full max-w-[380px]"
          style={{ height: `${viewportHeight}px` }}
        >
          {mapGeometry.tiles.map((tile) =>
            failedTiles[tile.key] ? null : (
              <img
                key={tile.key}
                src={tile.url}
                alt=""
                width={TILE_SIZE}
                height={TILE_SIZE}
                loading="lazy"
                draggable={false}
                onError={() =>
                  setFailedTiles((prev) => ({
                    ...prev,
                    [tile.key]: true,
                  }))
                }
                className="pointer-events-none absolute max-w-none select-none opacity-90 dark:brightness-90 dark:contrast-110"
                style={{
                  left: `${tile.left}px`,
                  top: `${tile.top}px`,
                  width: `${TILE_SIZE}px`,
                  height: `${TILE_SIZE}px`,
                }}
              />
            ),
          )}
        </div>
      </div>

      {/* Deterministic Vector Overlay: Accuracy Radius, Geo-fence, Trail & Position Marker */}
      <svg
        viewBox={`0 0 ${viewportWidth} ${viewportHeight}`}
        className="pointer-events-none relative z-10 h-full w-full"
        role="img"
        aria-label={`Map showing browser GPS position ${formatCoordinates(fix.latitude, fix.longitude)}`}
      >
        {mapGeometry.geofencePos && (
          <g>
            <circle
              cx={mapGeometry.geofencePos.x}
              cy={mapGeometry.geofencePos.y}
              r={mapGeometry.geofencePos.radiusPx}
              fill={geofenceBreached ? "rgba(220, 38, 38, 0.14)" : "rgba(16, 185, 129, 0.14)"}
              stroke={geofenceBreached ? "#dc2626" : "#059669"}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <circle
              cx={mapGeometry.geofencePos.x}
              cy={mapGeometry.geofencePos.y}
              r={4}
              fill={geofenceBreached ? "#dc2626" : "#059669"}
            />
          </g>
        )}

        {mapGeometry.parkingPos && (
          <g>
            <circle
              cx={mapGeometry.parkingPos.x}
              cy={mapGeometry.parkingPos.y}
              r={mapGeometry.parkingPos.radiusPx}
              fill={
                mapGeometry.parkingPos.alerted
                  ? "rgba(220, 38, 38, 0.12)"
                  : "rgba(37, 99, 235, 0.12)"
              }
              stroke={mapGeometry.parkingPos.alerted ? "#dc2626" : "#2563eb"}
              strokeWidth="1.75"
              strokeDasharray="3 3"
            />
            <rect
              x={mapGeometry.parkingPos.x - 5}
              y={mapGeometry.parkingPos.y - 5}
              width={10}
              height={10}
              rx={2}
              fill={mapGeometry.parkingPos.alerted ? "#dc2626" : "#2563eb"}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          </g>
        )}

        {trail.length > 1 && (
          <polyline
            fill="none"
            stroke="#0284c7"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={mapGeometry.trailPoints}
          />
        )}

        {/* GPS accuracy circle */}
        <circle
          cx={viewportWidth / 2}
          cy={viewportHeight / 2}
          r={mapGeometry.accuracyRadiusPx}
          fill={isLive ? "rgba(234, 88, 12, 0.16)" : "rgba(100, 116, 139, 0.18)"}
          stroke={isLive ? "#ea580c" : "#64748b"}
          strokeWidth="1.5"
        />

        {/* User device position marker */}
        <circle
          cx={viewportWidth / 2}
          cy={viewportHeight / 2}
          r={8}
          fill={isLive ? "#ea580c" : "#475569"}
          stroke="#ffffff"
          strokeWidth="2.5"
        />
      </svg>

      {/* Top Status Overlay */}
      <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-1.5">
        <span
          className={
            "rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide shadow-sm " +
            (isLive
              ? "bg-success text-white"
              : "bg-card/95 text-foreground border")
          }
        >
          {isLive ? "Live Browser GPS" : "Last Known GPS"}
        </span>
        <span className="rounded-full border bg-card/95 px-2.5 py-1 font-mono text-[11px] text-foreground shadow-sm">
          ±{Math.round(fix.accuracy)} m
        </span>
      </div>

      {/* Zoom & External Map Controls */}
      <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Zoom in map"
          className="flex h-8 w-8 items-center justify-center rounded-lg border bg-card/95 text-foreground shadow-sm hover:bg-card disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Zoom out map"
          className="flex h-8 w-8 items-center justify-center rounded-lg border bg-card/95 text-foreground shadow-sm hover:bg-card disabled:opacity-40"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        {onRequestLocation && (
          <button
            type="button"
            onClick={onRequestLocation}
            aria-label="Center on current GPS"
            title="Refresh GPS fix"
            className="flex h-8 w-8 items-center justify-center rounded-lg border bg-card/95 text-foreground shadow-sm hover:bg-card"
          >
            <Crosshair className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom Coordinates, Scale & Attribution */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 border-t bg-background/90 px-3 py-1.5 text-[11px] backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono font-medium text-foreground">
            {formatCoordinates(fix.latitude, fix.longitude)}
          </span>
          <span
            className="hidden items-center gap-1 text-[10px] text-muted-foreground sm:inline-flex"
            aria-hidden="true"
          >
            <span
              className="inline-block border-b-2 border-x border-foreground/60 px-1 text-[9px]"
              style={{ width: `${Math.round(mapGeometry.scaleWidthPx)}px` }}
            >
              {mapGeometry.scaleMeters}m
            </span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[10px] text-muted-foreground">
          <span>© OSM</span>
          <a
            href={buildOpenStreetMapUrl(fix.latitude, fix.longitude, zoom)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            Open map <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
