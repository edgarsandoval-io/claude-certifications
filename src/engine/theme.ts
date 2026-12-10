import { useEffect, useState } from "react";
import { useProgress } from "./store";

/** Resolves "auto" against the OS setting and applies it to <html data-theme>. */
export function useResolvedTheme(): "light" | "dark" {
  const { theme } = useProgress();
  const [osDark, setOsDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = (e: MediaQueryListEvent) => setOsDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const resolved = theme === "auto" ? (osDark ? "dark" : "light") : theme;
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);
  return resolved;
}
