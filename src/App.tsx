import { useEffect, useState } from "react";
import { useRoute, navigate } from "./router";
import { Home } from "./pages/Home";
import { Session, DayDone, RecallBlock } from "./pages/Session";
import { Library } from "./pages/Library";
import { GlossaryPeek } from "./components/GlossaryPeek";
import { ExamDay } from "./pages/Exam";
import { PLAN, TOTAL_DAYS } from "./content/plan";
import { TRACK, TRACKS, switchTrack } from "./content/track";
import { DAYS } from "./content";
import { isPreview, setPreview, update, useProgress, type BlockId } from "./engine/store";
import { useResolvedTheme } from "./engine/theme";
import { currentDay } from "./engine/learning";

export function App() {
  const route = useRoute();
  const p = useProgress();
  const theme = useResolvedTheme();
  const [section, a, b, c] = route;
  const day = Math.min(TOTAL_DAYS, Math.max(1, Number(a) || currentDay(p)));

  let page;
  if (section === "day") {
    if (b === "done") page = <DayDone day={day} />;
    else page = <Session day={day} block={b as BlockId | undefined} concept={Number(c) || 0} key={day} />;
  } else if (section === "exam") page = <ExamDay day={day} key={day} />;
  else if (section === "library") page = <Library tab={a} />;
  else if (section === "recall")
    page = (
      <div className="focus-col stack">
        <div style={{ textAlign: "center" }}>
          <span className="eyebrow">Recall</span>
          <h1 style={{ marginTop: 6 }}>What's due today</h1>
        </div>
        <RecallBlock day={currentDay(p)} onDone={() => navigate("/")} />
      </div>
    );
  else page = <Home />;

  const today = currentDay(p);
  const todayHref = PLAN[today - 1].kind === "mock" || !DAYS[today] ? `/exam/${today}` : `/day/${today}`;

  // Full page: hide the app chrome, widen the reading column, and use the whole screen.
  const [full, setFull] = useState(false);
  useEffect(() => {
    document.body.classList.toggle("fullpage", full);
    if (full && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    if (!full && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }, [full]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key.toLowerCase() !== "f" || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
      setFull((v) => !v);
    };
    // Leaving browser fullscreen with Esc also leaves full page.
    const onFs = () => { if (!document.fullscreenElement) setFull(false); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onFs); };
  }, []);

  return (
    <div className="shell">
      {full && (
        <button className="fullpage-exit" onClick={() => setFull(false)} title="Exit full page (F or Esc)">Exit full page</button>
      )}
      {isPreview() && (
        <div className="preview-banner">
          <span><b>Explore mode</b> — look around freely; nothing you do here is saved.</span>
          <button className="btn sm" onClick={() => setPreview(false)}>Exit and start for real</button>
        </div>
      )}
      <header className="topbar">
        <a className="wordmark" href="#/" aria-label="Kōan home">
          <svg width="30" height="30" viewBox="0 0 100 100" aria-hidden>
            <path d="M78 30A36 36 0 1 0 82 58" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round" />
          </svg>
          <span>
            <span className="wordmark-name">Kōan</span>
            <span className="wordmark-sub" style={{ display: "block" }}>{TRACK.code} · Foundations</span>
          </span>
        </a>
        <div className="track-switch" role="group" aria-label="Certification path">
          {TRACKS.map((t) => (
            <button key={t.id} className={t.id === TRACK.id ? "on" : ""} title={`${t.name} (${t.code})`} onClick={() => switchTrack(t.id)}>
              {t.short}
            </button>
          ))}
        </div>
        <nav className="nav">
          <a href="#/" className={!section ? "active" : ""}>Path</a>
          <a href={`#${todayHref}`} className={section === "day" || section === "exam" ? "active" : ""} onClick={(e) => { e.preventDefault(); navigate(todayHref); }}>Today</a>
          <a href="#/library/principles" className={section === "library" ? "active" : ""}>Library</a>
          <button title="Full page (F)" onClick={() => setFull(true)}>Full page</button>
          {!isPreview() && (
            <button title="Explore without saving" onClick={() => setPreview(true)}>Explore</button>
          )}
          <button
            title="Theme"
            aria-label="Toggle theme"
            onClick={() => update((d) => { d.theme = theme === "dark" ? "light" : "dark"; })}
          >
            {theme === "dark" ? "☾" : "☀"}
          </button>
        </nav>
      </header>
      <main>{page}</main>
      <GlossaryPeek />
    </div>
  );
}
