import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useStudy } from "@/store/study";

function sessionIdFromPath(pathname: string) {
  return decodeURIComponent(pathname.slice("/results/".length));
}

export function StudyRouteSync() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const hydrated = useStudy((state) => state.hydrated);
  const view = useStudy((state) => state.view);
  const resultId = useStudy((state) => state.resultId);
  const previous = useRef({ pathname, view, resultId, ready: false });

  useEffect(() => {
    void Promise.resolve(useStudy.persist.rehydrate()).then(() => {
      if (!useStudy.getState().hydrated) useStudy.getState().setHydrated();
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const study = useStudy.getState();
    const firstSync = !previous.current.ready;
    const pathChanged = previous.current.pathname !== pathname;
    const viewChanged = previous.current.view !== view || previous.current.resultId !== resultId;
    previous.current = { pathname, view, resultId, ready: true };

    if (firstSync || pathChanged) {
      if (pathname === "/quiz") {
        if (study.active && !study.active.submitted) study.resume();
        else void navigate({ to: "/", replace: true });
        return;
      }
      if (pathname.startsWith("/results/")) {
        const sessionId = sessionIdFromPath(pathname);
        if (study.sessions.some((session) => session.id === sessionId)) study.openResult(sessionId);
        else void navigate({ to: "/", replace: true });
        return;
      }
      if (study.view !== "home") study.openHome();
      return;
    }

    if (!viewChanged) return;
    if (view === "quiz" && pathname !== "/quiz") {
      void navigate({ to: "/quiz" });
      return;
    }
    if (view === "results" && resultId && pathname !== `/results/${resultId}`) {
      void navigate({ to: "/results/$sessionId", params: { sessionId: resultId } });
      return;
    }
    if (view === "home" && pathname !== "/") {
      void navigate({ to: "/" });
    }
  }, [hydrated, pathname, view, resultId, navigate]);

  return null;
}
