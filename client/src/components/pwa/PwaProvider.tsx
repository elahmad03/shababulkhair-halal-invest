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
import { WifiOff } from "lucide-react";
import { toast } from "sonner";
import { IosInstallDialog } from "./IosInstallDialog";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

interface PwaContextValue {
  canInstall: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isOnline: boolean;
  updateAvailable: boolean;
  isBannerDismissed: boolean;
  promptInstall: () => Promise<void>;
  applyUpdate: () => void;
  checkForUpdate: () => Promise<boolean>;
  dismissBanner: () => void;
}

const DISMISS_STORAGE_KEY = "sk_pwa_install_dismissed_at";
const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;

const PwaContext = createContext<PwaContextValue | null>(null);

function detectIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isClassicIOS = /iPad|iPhone|iPod/.test(ua);
  const isIPadOS =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return isClassicIOS || isIPadOS;
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as NavigatorWithStandalone;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function readDismissedState(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    if (!Number.isFinite(dismissedAt)) return false;
    return Date.now() - dismissedAt < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [isBannerDismissed, setIsBannerDismissed] = useState(true);
  const [iosDialogOpen, setIosDialogOpen] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const isReloadingRef = useRef(false);
  const wasOfflineRef = useRef(false);
  const updateToastShownRef = useRef(false);

  const applyUpdate = useCallback(() => {
    const waiting = waitingWorker ?? registrationRef.current?.waiting;
    if (!waiting) return;
    waiting.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const notifyUpdateAvailable = useCallback(
    (worker: ServiceWorker) => {
      setWaitingWorker(worker);
      if (updateToastShownRef.current) return;
      updateToastShownRef.current = true;

      toast("App update available", {
        description: "A newer version of Shababul Khair is ready.",
        duration: Infinity,
        action: {
          label: "Update",
          onClick: () => {
            worker.postMessage({ type: "SKIP_WAITING" });
          },
        },
      });
    },
    []
  );

  useEffect(() => {
    setIsIOS(detectIOS());
    setIsInstalled(detectStandalone());
    setIsOnline(navigator.onLine);
    setIsBannerDismissed(readDismissedState());

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };
    mediaQuery.addEventListener("change", handleDisplayModeChange);

    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        toast.success("Back online", {
          description: "Your connection has been restored.",
        });
      }
    };

    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      toast.success("App installed", {
        description:
          "Shababul Khair is now installed on your device for quick access.",
      });
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    let handleControllerChange: (() => void) | null = null;

    if ("serviceWorker" in navigator) {
      handleControllerChange = () => {
        if (isReloadingRef.current) return;
        isReloadingRef.current = true;
        window.location.reload();
      };

      navigator.serviceWorker.addEventListener(
        "controllerchange",
        handleControllerChange
      );

      navigator.serviceWorker
        .register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        })
        .then((registration) => {
          registrationRef.current = registration;

          if (registration.waiting && navigator.serviceWorker.controller) {
            notifyUpdateAvailable(registration.waiting);
          }

          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;

            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                notifyUpdateAvailable(installing);
              }
            });
          });
        })
        .catch(() => {
          // Service worker registration failures must never block app rendering
        });
    }

    return () => {
      mediaQuery.removeEventListener("change", handleDisplayModeChange);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      if (handleControllerChange && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          handleControllerChange
        );
      }
    };
  }, [notifyUpdateAvailable]);

  const dismissBanner = useCallback(() => {
    setIsBannerDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, []);

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIOS && !isInstalled) {
      setIosDialogOpen(true);
    }
  }, [deferredPrompt, isIOS, isInstalled]);

  const checkForUpdate = useCallback(async (): Promise<boolean> => {
    const registration = registrationRef.current;
    if (!registration) return false;
    try {
      await registration.update();
      if (registration.waiting) {
        notifyUpdateAvailable(registration.waiting);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [notifyUpdateAvailable]);

  const canInstall = !isInstalled && (deferredPrompt !== null || isIOS);

  const value = useMemo<PwaContextValue>(
    () => ({
      canInstall,
      isInstalled,
      isIOS,
      isOnline,
      updateAvailable: waitingWorker !== null,
      isBannerDismissed,
      promptInstall,
      applyUpdate,
      checkForUpdate,
      dismissBanner,
    }),
    [
      canInstall,
      isInstalled,
      isIOS,
      isOnline,
      waitingWorker,
      isBannerDismissed,
      promptInstall,
      applyUpdate,
      checkForUpdate,
      dismissBanner,
    ]
  );

  return (
    <PwaContext.Provider value={value}>
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-border bg-muted px-4 py-2 text-xs font-medium text-muted-foreground"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-destructive" />
          <span>
            You are offline. Live balances and transactions require a connection.
          </span>
        </div>
      )}
      {children}
      <IosInstallDialog open={iosDialogOpen} onOpenChange={setIosDialogOpen} />
    </PwaContext.Provider>
  );
}

export function usePwa(): PwaContextValue {
  const ctx = useContext(PwaContext);
  if (!ctx) {
    throw new Error("usePwa must be used within PwaProvider");
  }
  return ctx;
}
