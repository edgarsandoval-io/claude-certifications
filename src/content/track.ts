/**
 * Which certification path is active. The app holds one path in memory at a time: every content
 * module (blueprint, plan, days, exams) resolves against this value at load, and each path keeps
 * its own progress file. Switching paths stores the choice and reloads the page.
 */
export type TrackId = "dev" | "arch";
export interface TrackInfo {
  id: TrackId;
  code: string;
  name: string;
  short: string;
}
export const TRACKS: TrackInfo[] = [
  { id: "dev", code: "CCDV-F", name: "Claude Certified Developer – Foundations", short: "Developer" },
  { id: "arch", code: "CCAR-F", name: "Claude Certified Architect – Foundations", short: "Architect" },
];
const fromUrl = new URLSearchParams(window.location.search).get("track");
if (fromUrl === "dev" || fromUrl === "arch") localStorage.setItem("koan-track", fromUrl);
export const ACTIVE: TrackId = localStorage.getItem("koan-track") === "arch" ? "arch" : "dev";
export const TRACK = TRACKS.find((t) => t.id === ACTIVE)!;
export const isArch = ACTIVE === "arch";
export function switchTrack(id: TrackId) {
  if (id === ACTIVE) return;
  localStorage.setItem("koan-track", id);
  const url = new URL(window.location.href);
  url.searchParams.delete("track");
  url.hash = "/";
  window.location.href = url.toString();
  window.location.reload();
}
