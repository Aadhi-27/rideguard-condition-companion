import { z } from "zod";

export type GpsConnectionStatus =
  | "inactive"
  | "requesting"
  | "active"
  | "error"
  | "unavailable";

export type LocationPermissionState =
  | "prompt"
  | "granted"
  | "denied"
  | "unavailable"
  | "unknown";

export type GpsErrorCode =
  | "permission-denied"
  | "policy-blocked"
  | "insecure-context"
  | "position-unavailable"
  | "timeout"
  | "unsupported"
  | "unknown";

export type GpsCallOrigin = "getCurrentPosition" | "watchPosition" | "preflight";

export interface GpsErrorInfo {
  code: GpsErrorCode;
  message: string;
  source?: GpsCallOrigin | undefined;
  nativeCode?: number | null | undefined;
  nativeMessage?: string | null | undefined;
}

export interface GpsEnvironmentDiagnostics {
  origin: string;
  isSecureContext: boolean | null;
  inIframe: boolean;
  policyAllowsGeolocation: boolean | null;
  geolocationAvailable: boolean;
  permissionsApiSupported: boolean;
}

export const gpsFixSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  accuracy: z.number().finite().nonnegative(),
  speedMps: z.number().finite().nonnegative().nullable(),
  speedKmh: z.number().finite().nonnegative().nullable(),
  heading: z.number().finite().nullable(),
  timestamp: z.number().finite().positive(),
  source: z.literal("browser-gps"),
});

export type GpsFix = z.infer<typeof gpsFixSchema>;

export interface GeolocationPositionLike {
  coords: {
    latitude: number;
    longitude: number;
    accuracy: number;
    speed?: number | null;
    heading?: number | null;
  };
  timestamp: number;
}

export interface GeolocationErrorLike {
  code: number;
  message?: string;
}

export interface GeolocationLike {
  getCurrentPosition: (
    success: (pos: GeolocationPositionLike) => void,
    error?: (err: GeolocationErrorLike) => void,
    options?: PositionOptions,
  ) => void;
  watchPosition: (
    success: (pos: GeolocationPositionLike) => void,
    error?: (err: GeolocationErrorLike) => void,
    options?: PositionOptions,
  ) => number;
  clearWatch: (watchId: number) => void;
}

export interface GpsRequestResult {
  fix: GpsFix | null;
  error: GpsErrorInfo | null;
  permission: LocationPermissionState;
}

export const LAST_LOCATION_STORAGE_KEY = "rideguard.safety.lastLocation";

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

export function getGpsEnvironmentDiagnostics(
  overrideGeo?: GeolocationLike | null,
): GpsEnvironmentDiagnostics {
  const origin = hasWindow() && window.location?.origin ? window.location.origin : "unavailable";
  const isSecureContext =
    hasWindow() && typeof window.isSecureContext === "boolean" ? window.isSecureContext : null;

  let inIframe = false;
  if (hasWindow()) {
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
  }

  let policyAllowsGeolocation: boolean | null = null;
  if (typeof document !== "undefined") {
    const docWithPolicy = document as Document & {
      permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
      featurePolicy?: { allowsFeature?: (feature: string) => boolean };
    };
    const policy = docWithPolicy.permissionsPolicy ?? docWithPolicy.featurePolicy;
    if (policy && typeof policy.allowsFeature === "function") {
      try {
        policyAllowsGeolocation = policy.allowsFeature("geolocation");
      } catch {
        policyAllowsGeolocation = null;
      }
    }
  }

  const geolocationAvailable = isGeolocationSupported(overrideGeo);
  const permissionsApiSupported =
    typeof navigator !== "undefined" && typeof navigator.permissions?.query === "function";

  return {
    origin,
    isSecureContext,
    inIframe,
    policyAllowsGeolocation,
    geolocationAvailable,
    permissionsApiSupported,
  };
}

export function getGeolocationApi(override?: GeolocationLike | null): GeolocationLike | null {
  if (override !== undefined) return override;
  if (typeof navigator === "undefined") return null;
  const geo = navigator.geolocation;
  if (
    !geo ||
    typeof geo.getCurrentPosition !== "function" ||
    typeof geo.watchPosition !== "function" ||
    typeof geo.clearWatch !== "function"
  ) {
    return null;
  }
  return geo;
}

export function isGeolocationSupported(override?: GeolocationLike | null): boolean {
  return getGeolocationApi(override) !== null;
}

export async function queryLocationPermission(
  overrideGeo?: GeolocationLike | null,
): Promise<LocationPermissionState> {
  if (!isGeolocationSupported(overrideGeo)) {
    return "unavailable";
  }
  if (typeof navigator === "undefined" || !navigator.permissions?.query) {
    return "unknown";
  }
  try {
    const status = await navigator.permissions.query({
      name: "geolocation" as PermissionName,
    });
    if (status.state === "granted" || status.state === "denied" || status.state === "prompt") {
      return status.state;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

export function subscribeLocationPermission(
  onChange: (state: LocationPermissionState) => void,
  overrideGeo?: GeolocationLike | null,
): () => void {
  if (
    !isGeolocationSupported(overrideGeo) ||
    typeof navigator === "undefined" ||
    !navigator.permissions?.query
  ) {
    return () => {};
  }

  let disposed = false;
  let permissionStatus: PermissionStatus | null = null;

  const handlePermissionChange = () => {
    if (disposed || !permissionStatus) return;
    const st = permissionStatus.state;
    if (st === "granted" || st === "denied" || st === "prompt") {
      onChange(st);
    } else {
      onChange("unknown");
    }
  };

  void navigator.permissions
    .query({ name: "geolocation" as PermissionName })
    .then((status) => {
      if (disposed) return;
      permissionStatus = status;
      handlePermissionChange();
      if (typeof status.addEventListener === "function") {
        status.addEventListener("change", handlePermissionChange);
      } else {
        status.onchange = handlePermissionChange;
      }
    })
    .catch(() => {
      // Permissions API unsupported or blocked
    });

  return () => {
    disposed = true;
    if (!permissionStatus) return;
    if (typeof permissionStatus.removeEventListener === "function") {
      permissionStatus.removeEventListener("change", handlePermissionChange);
    } else if (permissionStatus.onchange === handlePermissionChange) {
      permissionStatus.onchange = null;
    }
  };
}

export function normalizeGeolocationPosition(position: GeolocationPositionLike): GpsFix | null {
  const rawSpeed = position.coords.speed;
  const speedMps =
    typeof rawSpeed === "number" && Number.isFinite(rawSpeed) && rawSpeed >= 0
      ? rawSpeed
      : null;
  const speedKmh = speedMps !== null ? Math.round(speedMps * 3.6 * 10) / 10 : null;

  const rawHeading = position.coords.heading;
  const heading =
    typeof rawHeading === "number" && Number.isFinite(rawHeading) ? rawHeading : null;

  const candidate = {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: Number.isFinite(position.coords.accuracy) ? Math.max(0, position.coords.accuracy) : 0,
    speedMps,
    speedKmh,
    heading,
    timestamp:
      typeof position.timestamp === "number" && Number.isFinite(position.timestamp) && position.timestamp > 0
        ? position.timestamp
        : Date.now(),
    source: "browser-gps" as const,
  };

  const parsed = gpsFixSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

export function mapGeolocationError(
  err: GeolocationErrorLike,
  options?: {
    source?: GpsCallOrigin;
    queriedPermission?: LocationPermissionState;
    diagnostics?: GpsEnvironmentDiagnostics;
  },
): GpsErrorInfo {
  const nativeCode = typeof err.code === "number" ? err.code : null;
  const nativeMessage = err.message?.trim() || null;
  const source = options?.source;
  const diag = options?.diagnostics ?? getGpsEnvironmentDiagnostics();

  switch (err.code) {
    case 1: {
      const mentionsPolicy =
        nativeMessage !== null && /permissions?[\s-]policy|feature[\s-]policy/i.test(nativeMessage);
      if (mentionsPolicy || diag.policyAllowsGeolocation === false) {
        return {
          code: "policy-blocked",
          message:
            "Geolocation is blocked by Permissions-Policy in this frame (for example, an embedded preview without allow=\"geolocation\"). Open this page directly in its own browser tab on the same origin.",
          source,
          nativeCode,
          nativeMessage,
        };
      }

      if (diag.isSecureContext === false) {
        return {
          code: "insecure-context",
          message:
            "Browser geolocation requires a secure HTTPS context (or localhost). Current page is not a secure context.",
          source,
          nativeCode,
          nativeMessage,
        };
      }

      if (options?.queriedPermission === "granted") {
        return {
          code: "permission-denied",
          message:
            "Browser origin permission reports Granted, yet geolocation failed with code 1. Check OS Location Services, embedded frame permissions, or browser origin match.",
          source,
          nativeCode,
          nativeMessage,
        };
      }

      return {
        code: "permission-denied",
        message:
          "Location permission was denied. Allow location access in browser settings (and verify this origin matches where you granted access) to enable GPS.",
        source,
        nativeCode,
        nativeMessage,
      };
    }
    case 2:
      return {
        code: "position-unavailable",
        message: "GPS signal or position is currently unavailable. Check device location services.",
        source,
        nativeCode,
        nativeMessage,
      };
    case 3:
      return {
        code: "timeout",
        message: "Location request timed out before a GPS fix arrived. Try again in an open area.",
        source,
        nativeCode,
        nativeMessage,
      };
    default:
      return {
        code: "unknown",
        message: nativeMessage || "Unable to read browser location.",
        source,
        nativeCode,
        nativeMessage,
      };
  }
}

export function readLastKnownLocation(): GpsFix | null {
  if (!hasWindow()) return null;
  try {
    const raw = window.localStorage.getItem(LAST_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = gpsFixSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveLastKnownLocation(fix: GpsFix): boolean {
  if (!hasWindow()) return false;
  const parsed = gpsFixSchema.safeParse(fix);
  if (!parsed.success) return false;
  try {
    window.localStorage.setItem(LAST_LOCATION_STORAGE_KEY, JSON.stringify(parsed.data));
    return true;
  } catch {
    return false;
  }
}

export function clearLastKnownLocation(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(LAST_LOCATION_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function requestCurrentPosition(options?: {
  geolocation?: GeolocationLike | null;
  positionOptions?: PositionOptions;
  persistLastKnown?: boolean;
}): Promise<GpsRequestResult> {
  const geo = getGeolocationApi(options?.geolocation);
  if (!geo) {
    return {
      fix: null,
      error: {
        code: "unsupported",
        message: "Browser geolocation is not supported on this device or browser.",
        source: "getCurrentPosition",
        nativeCode: null,
        nativeMessage: null,
      },
      permission: "unavailable",
    };
  }

  const diagnostics = getGpsEnvironmentDiagnostics(options?.geolocation);

  return new Promise<GpsRequestResult>((resolve) => {
    geo.getCurrentPosition(
      (position) => {
        const fix = normalizeGeolocationPosition(position);
        if (!fix) {
          resolve({
            fix: null,
            error: {
              code: "position-unavailable",
              message: "Received invalid GPS coordinates from browser.",
              source: "getCurrentPosition",
              nativeCode: null,
              nativeMessage: null,
            },
            permission: "granted",
          });
          return;
        }
        if (options?.persistLastKnown !== false) {
          saveLastKnownLocation(fix);
        }
        resolve({
          fix,
          error: null,
          permission: "granted",
        });
      },
      (err) => {
        void queryLocationPermission(options?.geolocation).then((queriedPermission) => {
          const mapped = mapGeolocationError(err, {
            source: "getCurrentPosition",
            queriedPermission,
            diagnostics,
          });
          const resolvedPermission: LocationPermissionState =
            queriedPermission === "granted" || queriedPermission === "denied" || queriedPermission === "prompt"
              ? queriedPermission
              : mapped.code === "permission-denied" || mapped.code === "policy-blocked"
                ? "denied"
                : "unknown";
          resolve({
            fix: null,
            error: mapped,
            permission: resolvedPermission,
          });
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 15_000,
        ...options?.positionOptions,
      },
    );
  });
}

export interface WatchLocationCallbacks {
  onFix: (fix: GpsFix) => void;
  onError: (error: GpsErrorInfo, permission: LocationPermissionState) => void;
}

export interface LocationWatchHandle {
  watchId: number | null;
  stop: () => void;
}

export function startLocationWatch(
  callbacks: WatchLocationCallbacks,
  options?: {
    geolocation?: GeolocationLike | null;
    positionOptions?: PositionOptions;
    persistLastKnown?: boolean;
  },
): LocationWatchHandle {
  const geo = getGeolocationApi(options?.geolocation);
  if (!geo) {
    callbacks.onError(
      {
        code: "unsupported",
        message: "Browser geolocation is not supported on this device or browser.",
        source: "watchPosition",
        nativeCode: null,
        nativeMessage: null,
      },
      "unavailable",
    );
    return {
      watchId: null,
      stop: () => {},
    };
  }

  const diagnostics = getGpsEnvironmentDiagnostics(options?.geolocation);
  let stopped = false;

  const watchId = geo.watchPosition(
    (position) => {
      if (stopped) return;
      const fix = normalizeGeolocationPosition(position);
      if (!fix) {
        callbacks.onError(
          {
            code: "position-unavailable",
            message: "Received invalid GPS coordinates from browser.",
            source: "watchPosition",
            nativeCode: null,
            nativeMessage: null,
          },
          "granted",
        );
        return;
      }
      if (options?.persistLastKnown !== false) {
        saveLastKnownLocation(fix);
      }
      callbacks.onFix(fix);
    },
    (err) => {
      if (stopped) return;
      void queryLocationPermission(options?.geolocation).then((queriedPermission) => {
        if (stopped) return;
        const mapped = mapGeolocationError(err, {
          source: "watchPosition",
          queriedPermission,
          diagnostics,
        });
        const resolvedPermission: LocationPermissionState =
          queriedPermission === "granted" || queriedPermission === "denied" || queriedPermission === "prompt"
            ? queriedPermission
            : mapped.code === "permission-denied" || mapped.code === "policy-blocked"
              ? "denied"
              : "unknown";
        callbacks.onError(mapped, resolvedPermission);
      });
    },
    {
      enableHighAccuracy: true,
      timeout: 12_000,
      maximumAge: 5_000,
      ...options?.positionOptions,
    },
  );

  return {
    watchId,
    stop: () => {
      if (stopped) return;
      stopped = true;
      geo.clearWatch(watchId);
    },
  };
}

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatCoordinates(latitude: number, longitude: number): string {
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

export function formatTimestamp(timestamp: number | null): string {
  if (!timestamp || !Number.isFinite(timestamp)) return "Never";
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return new Date(timestamp).toISOString();
  }
}

export function buildOpenStreetMapUrl(latitude: number, longitude: number, zoom = 16): string {
  const lat = latitude.toFixed(6);
  const lon = longitude.toFixed(6);
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${zoom}/${lat}/${lon}`;
}
