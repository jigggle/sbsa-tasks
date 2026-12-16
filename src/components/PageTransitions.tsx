"use client";
// Same-document view transitions for in-app link clicks (no dependency).
// Root crossfades; the active group chip, page title and the opened task row morph (names set in globals.css / data-vt).
// Skipped when the browser lacks the API or the user prefers reduced motion; then Next's Link navigates as normal.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
type VTDoc = Document & { startViewTransition?: (cb: () => Promise<void>) => VT };

export function PageTransitions() {
  const router = useRouter();
  const path = usePathname();
  const settle = useRef<(() => void) | null>(null);

  useEffect(() => { settle.current?.(); settle.current = null; }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      const doc = document as VTDoc;
      if (!doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      e.preventDefault();
      const hero = a.closest<HTMLElement>("[data-vt]");
      if (hero) hero.style.setProperty("view-transition-name", hero.dataset.vt!);
      // Resolve as soon as the new route has committed. No rAF here: rendering is paused during the update.
      const vt = doc.startViewTransition(() => new Promise<void>((resolve) => {
        if (hero) hero.style.removeProperty("view-transition-name");
        const t = setTimeout(resolve, 1500);
        settle.current = () => { clearTimeout(t); resolve(); };
        router.push(url.pathname + url.search + url.hash);
      }));
      const quiet = () => {};
      vt.ready.catch(quiet); vt.finished.catch(quiet); vt.updateCallbackDone.catch(quiet);
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [router]);

  return null;
}
