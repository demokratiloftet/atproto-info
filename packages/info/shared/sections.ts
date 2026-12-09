import { filterByAudience } from "./visibility.ts";
import { type InfoCard } from "./types.ts";

/** The cards under one section heading. */
export type InfoSection = { section: string; cards: InfoCard[] };

/**
 * Groups cards by `section`. Sections listed in `sectionOrder` come first, in
 * that order; the rest follow in the order they first appear in `cards`.
 * Listed sections without cards are left out. Within a section, cards are
 * sorted by `order`, lowest first, and cards with the same `order` by title.
 * Does not change `cards`.
 */
export function groupBySection(
  cards: readonly InfoCard[],
  sectionOrder?: readonly string[],
): InfoSection[] {
  const bySection = new Map<string, InfoCard[]>();
  for (const card of cards) {
    const section = card.value.section;
    let list = bySection.get(section);
    if (!list) {
      list = [];
      bySection.set(section, list);
    }
    list.push(card);
  }

  const result: InfoSection[] = [];

  for (const section of sectionOrder ?? []) {
    const sectionCards = bySection.get(section);
    if (sectionCards !== undefined) {
      result.push({ section, cards: sectionCards });
      bySection.delete(section);
    }
  }

  for (const [section, sectionCards] of bySection) {
    result.push({ section, cards: sectionCards });
  }

  for (const group of result) {
    group.cards.sort(
      (a, b) =>
        a.value.order - b.value.order ||
        a.value.title.localeCompare(b.value.title),
    );
  }

  return result;
}

/**
 * The sections the current user should see: cards filtered by `hasRole`
 * and grouped by `groupBySection`.
 */
export function visibleSections(
  cards: readonly InfoCard[],
  hasRole: (role: string) => boolean,
  sectionOrder?: readonly string[],
): InfoSection[] {
  return groupBySection(filterByAudience(cards, hasRole), sectionOrder);
}
