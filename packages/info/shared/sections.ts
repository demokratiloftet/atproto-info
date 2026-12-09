import { type InfoCard } from "./types.ts";

/** The cards under one section heading. */
export type InfoSection = { section: string; cards: InfoCard[] };

/**
 * Groups cards by `section`. Sections come in the order they first appear in
 * `cards`. Within a section, cards are sorted by `order`, lowest first, and
 * cards with the same `order` by title. Does not change `cards`.
 */
export function groupBySection(cards: readonly InfoCard[]): InfoSection[] {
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
  const groupedCards: InfoSection[] = [...bySection.entries()].map(
    ([section, cards]) => ({ section, cards }),
  );
  for (const group of groupedCards) {
    group.cards.sort(
      (a, b) =>
        a.value.order - b.value.order ||
        a.value.title.localeCompare(b.value.title),
    );
  }

  return groupedCards;
}
