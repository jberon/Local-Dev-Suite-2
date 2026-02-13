export function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export function formatExpiry(expiresAt: number | null): string {
  if (!expiresAt) return "Never";
  const diff = expiresAt - Date.now();
  if (diff < 0) return "Expired";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m left`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h left`;
  return `${Math.floor(diff / 86400000)}d left`;
}

export const EXPIRY_OPTIONS: Record<string, number | undefined> = {
  "1h": 3600000,
  "24h": 86400000,
  "7d": 604800000,
  "30d": 2592000000,
  "never": undefined,
};
