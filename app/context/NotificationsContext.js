"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { orderSoundKey, playNotificationSound, pushSoundKey } from "../lib/notificationSound";
import { useAuth } from "./AuthContext";

const NotificationsContext = createContext(null);

const POLL_INTERVAL_MS = 5 * 60_000;
const SOUND_POLL_INTERVAL_MS = 30_000;
const MIN_FETCH_GAP_MS = 5_000;

let inflightOrderRequest = null;
let inflightVendorRequest = null;

let lastOrderFetchAt = 0;
let lastVendorFetchAt = 0;

async function fetchOrderNotifications() {
  const now = Date.now();

  if (inflightOrderRequest) {
    return inflightOrderRequest;
  }

  if (now - lastOrderFetchAt < MIN_FETCH_GAP_MS) {
    return {
      success: false,
      skipped: true,
      data: null,
    };
  }

  inflightOrderRequest = fetch("/api/orders/notifications", {
    cache: "no-store",
    credentials: "include",
  })
    .then(async (res) => {
      if (res.status === 401) {
        return {
          success: true,
          data: [],
        };
      }

      if (!res.ok) {
        throw new Error(
          `Failed to fetch notifications: ${res.status}`
        );
      }

      const data = await res.json();

      return {
        success: true,
        data: data?.success ? data.data || [] : [],
      };
    })
    .catch((error) => {
      console.error(
        "Failed to fetch order notifications:",
        error
      );

      return {
        success: false,
        data: null,
      };
    })
    .finally(() => {
      inflightOrderRequest = null;
      lastOrderFetchAt = Date.now();
    });

  return inflightOrderRequest;
}

async function fetchPendingVendorRequestsCount() {
  const now = Date.now();

  if (inflightVendorRequest) {
    return inflightVendorRequest;
  }

  if (now - lastVendorFetchAt < MIN_FETCH_GAP_MS) {
    return {
      success: false,
      skipped: true,
      count: null,
    };
  }

  inflightVendorRequest = fetch(
    "/api/vendor-requests?status=pending&limit=1",
    {
      cache: "no-store",
      credentials: "include",
    }
  )
    .then(async (res) => {
      if (res.status === 401 || res.status === 403) {
        return {
          success: true,
          count: 0,
        };
      }

      if (!res.ok) {
        throw new Error(
          `Failed to fetch vendor requests: ${res.status}`
        );
      }

      const data = await res.json();

      return {
        success: true,
        count: Number(data?.pagination?.total || 0),
        latestRequest: data?.data?.[0],
      };
    })
    .catch((error) => {
      console.error(
        "Failed to fetch pending vendor requests:",
        error
      );

      return {
        success: false,
        count: null,
      };
    })
    .finally(() => {
      inflightVendorRequest = null;
      lastVendorFetchAt = Date.now();
    });

  return inflightVendorRequest;
}

function mergeAdminVendorRequests(notices, count) {
  if (count <= 0) {
    return notices;
  }

  return [
    {
      _id: "vendor-requests",
      type: "vendor-request",
      text: `${count} vendor requests pending`,
      count,
    },
    ...notices,
  ];
}

export function NotificationsProvider({ children }) {
  const {
    user,
    loading: authLoading,
  } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [vendorRequestsCount, setVendorRequestsCount] =
    useState(0);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioRef = useRef(null);
  const soundHistory = useRef({ userId: null, ordersLoaded: false, latestRequest: null, seen: new Set() });

  const pollTimerRef = useRef(null);
  const initialLoadTimerRef = useRef(null);

  const userId = user?._id
    ? String(user._id)
    : null;

  const userRole = user?.role || null;

  const canReceiveNotifications = Boolean(
    userRole &&
      ["customer", "admin", "vendor"].includes(userRole)
  );

  useEffect(() => {
    soundHistory.current = { userId, ordersLoaded: false, latestRequest: null, seen: new Set() };
  }, [userId, userRole]);

  useEffect(() => () => {
    void audioRef.current?.close().catch(() => {});
    audioRef.current = null;
  }, []);

  const toggleSound = useCallback(async () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      return true;
    }

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;

    try {
      const context = audioRef.current ??= new AudioContext();
      await context.resume();
      if (context.state !== "running") return false;
      playNotificationSound(context);
      setSoundEnabled(true);
      return true;
    } catch {
      return false;
    }
  }, [soundEnabled]);

  const recordSounds = useCallback((keys, allowSound) => {
    const { seen } = soundHistory.current;
    const hasNew = keys.some((key) => !seen.has(key));
    keys.forEach((key) => seen.add(key));
    while (seen.size > 250) seen.delete(seen.values().next().value);

    const context = audioRef.current;
    if (!allowSound || !soundEnabled || !document.hasFocus() || document.visibilityState !== "visible" || context?.state !== "running") {
      return false;
    }
    if (hasNew) playNotificationSound(context);
    return keys.length > 0;
  }, [soundEnabled]);

  const loadNotifications = useCallback(async () => {
    if (!canReceiveNotifications) {
      return;
    }

    const history = soundHistory.current;
    const [orderResult, vendorResult] = await Promise.all([
      fetchOrderNotifications(),
      userRole === "admin" ? fetchPendingVendorRequestsCount() : null,
    ]);
    if (history !== soundHistory.current || history.userId !== userId) return;

    const newKeys = [];
    const baselineKeys = [];
    if (orderResult.success) {
      const keys = orderResult.data.map((notice) => orderSoundKey(notice, userRole));
      (history.ordersLoaded ? newKeys : baselineKeys).push(...keys);
      history.ordersLoaded = true;
    }
    if (vendorResult?.success) {
      const latest = vendorResult.latestRequest;
      const current = latest ? `${latest.createdAt}:${latest._id}` : "";
      if (history.latestRequest === null || current > history.latestRequest) {
        if (latest) {
          (history.latestRequest === null ? baselineKeys : newKeys).push(`vendor-request:${latest._id}`);
        }
        history.latestRequest = current;
      }
      setVendorRequestsCount(vendorResult.count);
    }
    recordSounds(baselineKeys, false);
    recordSounds(newKeys, true);
    if (orderResult.success) setNotifications(orderResult.data);
  }, [
    canReceiveNotifications,
    userRole,
    userId,
    recordSounds,
  ]);

  useEffect(() => {
    if (
      authLoading ||
      !canReceiveNotifications
    ) {
      return;
    }

    const stopInitialLoadTimer = () => {
      if (initialLoadTimerRef.current) {
        clearTimeout(
          initialLoadTimerRef.current
        );

        initialLoadTimerRef.current = null;
      }
    };

    const stopPolling = () => {
      if (pollTimerRef.current) {
        clearInterval(
          pollTimerRef.current
        );

        pollTimerRef.current = null;
      }
    };

    const startPolling = () => {
      stopPolling();

      pollTimerRef.current = setInterval(
        () => {
          if (
            document.visibilityState ===
            "visible"
          ) {
            void loadNotifications();
          }
        },
        soundEnabled ? SOUND_POLL_INTERVAL_MS : POLL_INTERVAL_MS
      );
    };

    const onVisibilityChange = () => {
      if (
        document.visibilityState ===
        "visible"
      ) {
        void loadNotifications();
        startPolling();
      } else {
        stopPolling();
      }
    };

    initialLoadTimerRef.current =
      setTimeout(() => {
        void loadNotifications();
      }, 500);

    if (
      document.visibilityState ===
      "visible"
    ) {
      startPolling();
    }

    document.addEventListener(
      "visibilitychange",
      onVisibilityChange
    );

    return () => {
      stopInitialLoadTimer();
      stopPolling();

      document.removeEventListener(
        "visibilitychange",
        onVisibilityChange
      );
    };
  }, [
    authLoading,
    canReceiveNotifications,
    userId,
    loadNotifications,
    soundEnabled,
  ]);

  useEffect(() => {
    if (!canReceiveNotifications) {
      setNotifications([]);
      setVendorRequestsCount(0);
    }
  }, [canReceiveNotifications]);

  useEffect(() => {
    if (!userId || !navigator.serviceWorker) return;
    const onPush = (event) => {
      if (event.data?.type !== "mn-mart-notification") return;
      const key = pushSoundKey(event.data.eventId);
      if (!key) return;
      const handled = recordSounds([key], Boolean(event.ports[0]));
      event.ports[0]?.postMessage(handled);
      if (document.visibilityState === "visible") void loadNotifications();
    };
    navigator.serviceWorker.addEventListener("message", onPush);
    return () => navigator.serviceWorker.removeEventListener("message", onPush);
  }, [userId, recordSounds, loadNotifications]);

  const markAsRead = useCallback(
    async (noticeId) => {
      try {
        if (noticeId === "vendor-requests") {
          return true;
        }

        const res = await fetch(
          "/api/orders/notifications",
          {
            method: "PATCH",
            credentials: "include",
            headers: {
              "Content-Type":
                "application/json",
            },
            body: JSON.stringify({
              orderId: noticeId,
            }),
          }
        );

        if (!res.ok) {
          throw new Error(
            `Failed to mark notification as read: ${res.status}`
          );
        }

        const data = await res.json();

        if (!data?.success) {
          return false;
        }

        setNotifications(
          (previousNotifications) =>
            previousNotifications.filter(
              (notice) =>
                notice._id !== noticeId
            )
        );

        return true;
      } catch (error) {
        console.error(
          "Failed to mark notification as read:",
          error
        );

        return false;
      }
    },
    []
  );

  const visibleNotifications = useMemo(() => {
    if (!canReceiveNotifications) {
      return [];
    }

    return userRole === "admin"
      ? mergeAdminVendorRequests(notifications, vendorRequestsCount)
      : notifications;
  }, [
    canReceiveNotifications,
    notifications,
    userRole,
    vendorRequestsCount,
  ]);

  const visibleVendorRequestsCount =
    useMemo(() => {
      if (
        !canReceiveNotifications ||
        userRole !== "admin"
      ) {
        return 0;
      }

      return vendorRequestsCount;
    }, [
      canReceiveNotifications,
      userRole,
      vendorRequestsCount,
    ]);

  const totalCount = useMemo(() => {
    return visibleNotifications.reduce(
      (total, notice) =>
        total + (notice.count || 1),
      0
    );
  }, [visibleNotifications]);

  const value = useMemo(
    () => ({
      notifications:
        visibleNotifications,

      vendorRequestsCount:
        visibleVendorRequestsCount,

      totalCount,

      markAsRead,

      refresh: loadNotifications,
      soundEnabled,
      toggleSound,
    }),
    [
      visibleNotifications,
      visibleVendorRequestsCount,
      totalCount,
      markAsRead,
      loadNotifications,
      soundEnabled,
      toggleSound,
    ]
  );

  return (
    <NotificationsContext.Provider
      value={value}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(
    NotificationsContext
  );

  if (!context) {
    throw new Error(
      "useNotifications must be used inside NotificationsProvider"
    );
  }

  return context;
}