import { useState, useEffect } from "react";
import { ShieldCheck, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface PrivacyBadgeProps {
  className?: string;
}

export function PrivacyBadge({ className }: PrivacyBadgeProps) {
  const [airGapMode, setAirGapMode] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("localforge-air-gap-mode");
    setAirGapMode(stored === "true");

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "localforge-air-gap-mode") {
        setAirGapMode(e.newValue === "true");
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const stored = localStorage.getItem("localforge-air-gap-mode");
      setAirGapMode(stored === "true");
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className={cn(
        "flex items-center gap-1.5",
        className
      )}
      data-testid="privacy-badge"
    >
      {airGapMode ? (
        <>
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="text-xs text-emerald-600 dark:text-emerald-400">Fully Private</span>
        </>
      ) : (
        <>
          <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span className="text-xs text-blue-600 dark:text-blue-400">Local AI</span>
        </>
      )}
    </div>
  );
}
