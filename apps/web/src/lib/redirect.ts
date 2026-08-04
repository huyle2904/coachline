export const RETURN_TO_COOKIE = "coachline_return_to";

export function safeInternalPath(value: string | null | undefined, fallback = "/library"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("\r") || value.includes("\n")) return fallback;
  return value;
}
