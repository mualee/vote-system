export type LiveView = "vote" | "score" | "qr";

export function isLiveView(value: unknown): value is LiveView {
  return value === "vote" || value === "score" || value === "qr";
}
