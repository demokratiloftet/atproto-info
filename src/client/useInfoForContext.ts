import { useEffect, useMemo, useRef, useState } from "react";
import { visibleSections, type InfoSection } from "../shared/sections.ts";
import type { InfoCard } from "../shared/types.ts";

/**
 * Fetches the info cards for a context. Written by the app, which knows its
 * own API. Pass `signal` on to `fetch`, so the request is aborted when it is
 * no longer needed.
 */
export type LoadInfoCards = (
  context: string,
  signal: AbortSignal,
) => Promise<InfoCard[]>;

export type InfoForContextOptions = {
  /** Called when the hook first runs and whenever `context` changes. */
  load: LoadInfoCards;
  /** Whether the current user has a role. See `filterByAudience`. */
  hasRole: (role: string) => boolean;
  /** Section names in the order they should be shown. See `groupBySection`. */
  sectionOrder?: readonly string[];
};

export type InfoForContext = {
  /** The cards the current user should see, grouped by section. */
  sections: InfoSection[];
  /** True until `load` has answered for the current `context`. */
  loading: boolean;
  /** What `load` failed with, or `undefined`. */
  error: unknown;
};

// The outcome of one `load` call, together with the context it was for.
type Result =
  { context: string; cards: InfoCard[] } | { context: string; error: unknown };

/**
 * The info cards for `context` that the current user should see, ready to show.
 *
 * Calls `load` when it first runs and again only when `context` changes; the
 * latest `load` is always used. When `hasRole` or `sectionOrder` change, the
 * cards are filtered and grouped again without loading them again.
 */
export function useInfoForContext(
  context: string,
  { load, hasRole, sectionOrder }: InfoForContextOptions,
): InfoForContext {
  const [result, setResult] = useState<Result | undefined>(undefined);

  // Keep the latest `load` without making the effect below depend on it,
  // so an app that passes a new function on every render does not reload.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    const controller = new AbortController();

    loadRef.current(context, controller.signal).then(
      (cards) => {
        if (!controller.signal.aborted) setResult({ context, cards });
      },
      (error: unknown) => {
        // An aborted request is not an error: its context is no longer wanted.
        if (!controller.signal.aborted) setResult({ context, error });
      },
    );

    return () => controller.abort();
  }, [context]);

  // A result for another context is outdated: treat it as still loading.
  const current = result?.context === context ? result : undefined;

  const sections = useMemo(
    () =>
      current !== undefined && "cards" in current
        ? visibleSections(current.cards, hasRole, sectionOrder)
        : [],
    [current, hasRole, sectionOrder],
  );

  return {
    sections,
    loading: current === undefined,
    error:
      current !== undefined && "error" in current ? current.error : undefined,
  };
}
