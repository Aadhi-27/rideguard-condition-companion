import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearLastKnownLocation,
  getGpsEnvironmentDiagnostics,
  isGeolocationSupported,
  queryLocationPermission,
  readLastKnownLocation,
  requestCurrentPosition,
  startLocationWatch,
  subscribeLocationPermission,
  type GeolocationLike,
  type GpsConnectionStatus,
  type GpsEnvironmentDiagnostics,
  type GpsErrorInfo,
  type GpsFix,
  type LocationPermissionState,
  type LocationWatchHandle,
} from "./location";

export interface UseBrowserGpsResult {
  supported: boolean;
  status: GpsConnectionStatus;
  permission: LocationPermissionState;
  isTracking: boolean;
  isLive: boolean;
  fix: GpsFix | null;
  lastKnownFix: GpsFix | null;
  trail: GpsFix[];
  error: GpsErrorInfo | null;
  updatedAt: number | null;
  diagnostics: GpsEnvironmentDiagnostics;
  refreshDiagnostics: () => Promise<void>;
  requestSingleFix: () => Promise<GpsFix | null>;
  startTracking: () => void;
  stopTracking: () => void;
  clearSavedLocation: () => void;
}

const MAX_TRAIL_POINTS = 50;

const SSR_SAFE_DIAGNOSTICS: GpsEnvironmentDiagnostics = {
  origin: "checking…",
  isSecureContext: null,
  inIframe: false,
  policyAllowsGeolocation: null,
  geolocationAvailable: false,
  permissionsApiSupported: false,
};

export function useBrowserGps(options?: {
  geolocation?: GeolocationLike | null;
  loadSavedOnMount?: boolean;
}): UseBrowserGpsResult {
  const geolocationOverride = options?.geolocation;
  const loadSavedOnMount = options?.loadSavedOnMount ?? true;

  const [supported, setSupported] = useState<boolean>(true);
  const [status, setStatus] = useState<GpsConnectionStatus>("inactive");
  const [permission, setPermission] = useState<LocationPermissionState>("unknown");
  const [isTracking, setIsTracking] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [lastKnownFix, setLastKnownFix] = useState<GpsFix | null>(null);
  const [trail, setTrail] = useState<GpsFix[]>([]);
  const [error, setError] = useState<GpsErrorInfo | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [diagnostics, setDiagnostics] = useState<GpsEnvironmentDiagnostics>(SSR_SAFE_DIAGNOSTICS);

  const watchRef = useRef<LocationWatchHandle | null>(null);
  const mountedRef = useRef(true);

  const stopWatcher = useCallback(() => {
    if (watchRef.current) {
      watchRef.current.stop();
      watchRef.current = null;
    }
  }, []);

  const applyPermissionUpdate = useCallback((nextPerm: LocationPermissionState) => {
    setPermission(nextPerm);
    // Clear stale cached permission-denied errors when browser permission changes to granted/prompt
    if (nextPerm === "granted" || nextPerm === "prompt") {
      setError((prev) => (prev?.code === "permission-denied" ? null : prev));
      setStatus((prev) => (prev === "error" ? "inactive" : prev));
    }
  }, []);

  const refreshDiagnostics = useCallback(async () => {
    const nextDiag = getGpsEnvironmentDiagnostics(geolocationOverride);
    if (!mountedRef.current) return;
    setDiagnostics(nextDiag);
    setSupported(nextDiag.geolocationAvailable);

    if (!nextDiag.geolocationAvailable) {
      setStatus("unavailable");
      setPermission("unavailable");
      return;
    }

    const perm = await queryLocationPermission(geolocationOverride);
    if (!mountedRef.current) return;
    applyPermissionUpdate(perm);
  }, [applyPermissionUpdate, geolocationOverride]);

  useEffect(() => {
    mountedRef.current = true;
    const initialDiag = getGpsEnvironmentDiagnostics(geolocationOverride);
    setDiagnostics(initialDiag);
    const isSup = initialDiag.geolocationAvailable;
    setSupported(isSup);

    let unsubscribePerm = () => {};

    if (!isSup) {
      setStatus("unavailable");
      setPermission("unavailable");
      setError({
        code: "unsupported",
        message: "Browser geolocation is not supported in this environment.",
        source: "preflight",
        nativeCode: null,
        nativeMessage: null,
      });
    } else {
      unsubscribePerm = subscribeLocationPermission((perm) => {
        if (!mountedRef.current) return;
        applyPermissionUpdate(perm);
      }, geolocationOverride);
    }

    if (loadSavedOnMount) {
      const saved = readLastKnownLocation();
      if (saved) {
        setLastKnownFix(saved);
        setFix(saved);
        setUpdatedAt(saved.timestamp);
      }
    }

    const handleFocusOrVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refreshDiagnostics();
    };

    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);

    return () => {
      mountedRef.current = false;
      unsubscribePerm();
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
      stopWatcher();
    };
  }, [applyPermissionUpdate, geolocationOverride, loadSavedOnMount, refreshDiagnostics, stopWatcher]);

  const recordFix = useCallback((nextFix: GpsFix) => {
    setFix(nextFix);
    setLastKnownFix(nextFix);
    setUpdatedAt(nextFix.timestamp);
    setIsLive(true);
    setStatus("active");
    setPermission("granted");
    setError(null);
    setTrail((prev) => {
      const last = prev[prev.length - 1];
      if (
        last &&
        last.latitude === nextFix.latitude &&
        last.longitude === nextFix.longitude &&
        last.timestamp === nextFix.timestamp
      ) {
        return prev;
      }
      return [...prev, nextFix].slice(-MAX_TRAIL_POINTS);
    });
  }, []);

  const requestSingleFix = useCallback(async (): Promise<GpsFix | null> => {
    const nextDiag = getGpsEnvironmentDiagnostics(geolocationOverride);
    setDiagnostics(nextDiag);

    if (!nextDiag.geolocationAvailable) {
      setSupported(false);
      setStatus("unavailable");
      setPermission("unavailable");
      setError({
        code: "unsupported",
        message: "Browser geolocation is not supported on this device.",
        source: "getCurrentPosition",
        nativeCode: null,
        nativeMessage: null,
      });
      return null;
    }

    setStatus("requesting");
    setError(null);

    const requestOptions =
      geolocationOverride !== undefined ? { geolocation: geolocationOverride } : undefined;
    const result = await requestCurrentPosition(requestOptions);
    if (!mountedRef.current) return result.fix;

    setPermission(result.permission);
    if (result.fix) {
      recordFix(result.fix);
      return result.fix;
    }

    setIsLive(false);
    setStatus(result.error?.code === "unsupported" ? "unavailable" : "error");
    setError(
      result.error ?? {
        code: "unknown",
        message: "Could not obtain current location.",
        source: "getCurrentPosition",
        nativeCode: null,
        nativeMessage: null,
      },
    );
    return null;
  }, [geolocationOverride, recordFix]);

  const startTracking = useCallback(() => {
    const nextDiag = getGpsEnvironmentDiagnostics(geolocationOverride);
    setDiagnostics(nextDiag);

    if (!nextDiag.geolocationAvailable) {
      setSupported(false);
      setStatus("unavailable");
      setPermission("unavailable");
      setIsTracking(false);
      setIsLive(false);
      setError({
        code: "unsupported",
        message: "Browser geolocation is not supported on this device.",
        source: "watchPosition",
        nativeCode: null,
        nativeMessage: null,
      });
      return;
    }

    stopWatcher();
    setStatus("requesting");
    setIsTracking(true);
    setError(null);

    const watchOptions =
      geolocationOverride !== undefined ? { geolocation: geolocationOverride } : undefined;

    watchRef.current = startLocationWatch(
      {
        onFix: (nextFix) => {
          if (!mountedRef.current) return;
          recordFix(nextFix);
        },
        onError: (errInfo, permState) => {
          if (!mountedRef.current) return;
          setPermission(permState);
          setIsLive(false);
          setError(errInfo);
          if (
            errInfo.code === "permission-denied" ||
            errInfo.code === "policy-blocked" ||
            errInfo.code === "insecure-context" ||
            errInfo.code === "unsupported"
          ) {
            stopWatcher();
            setIsTracking(false);
            setStatus(errInfo.code === "unsupported" ? "unavailable" : "error");
          } else {
            setStatus("error");
          }
        },
      },
      watchOptions,
    );
  }, [geolocationOverride, recordFix, stopWatcher]);

  const stopTracking = useCallback(() => {
    stopWatcher();
    setIsTracking(false);
    setIsLive(false);
    if (!isGeolocationSupported(geolocationOverride)) {
      setStatus("unavailable");
      return;
    }
    setStatus("inactive");
  }, [geolocationOverride, stopWatcher]);

  const clearSavedLocation = useCallback(() => {
    clearLastKnownLocation();
    setLastKnownFix(null);
    if (!isTracking && !isLive) {
      setFix(null);
      setUpdatedAt(null);
    }
    setTrail([]);
  }, [isLive, isTracking]);

  return {
    supported,
    status,
    permission,
    isTracking,
    isLive,
    fix,
    lastKnownFix,
    trail,
    error,
    updatedAt,
    diagnostics,
    refreshDiagnostics,
    requestSingleFix,
    startTracking,
    stopTracking,
    clearSavedLocation,
  };
}
