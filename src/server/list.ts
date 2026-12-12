import { INFO_CARD_COLLECTION, type InfoCard } from "../shared/types.ts";
import { parseInfoCard } from "./parse.ts";

/**
 * What `listInfoCards` needs from an AT Protocol client: a way to call
 * `com.atproto.repo.listRecords`. The client from atproto-client fits, and so
 * does a small fake in tests.
 */
export type RecordLister = {
  rpc(
    method: "com.atproto.repo.listRecords",
    params: {
      repo: string;
      collection: string;
      limit?: number;
      cursor?: string;
    },
  ): Promise<{
    records: unknown[];
    cursor?: string;
  }>;
};

// The most records a PDS returns in one `listRecords` call.
const PAGE_SIZE = 100;

// An emergency brake, not a normal limit: a repo is not expected to come near
// it. If it is reached, something is wrong, so we throw rather than return
// some of the cards.
const MAX_PAGES = 100;

/**
 * The valid info cards for `context` in `repo`.
 *
 * Reads the whole info card collection, a page at a time, and keeps the cards
 * whose `context` matches. `listRecords` cannot filter by context, so the cost
 * grows with every card in the repo, not just the ones for `context`: cache
 * the result rather than calling this on every request.
 *
 * Invalid cards are left out. Throws if the client fails, if the PDS returns
 * a cursor it has returned before, or if the collection holds more than
 * 10 000 records, so a result is never silently incomplete. The cards are not
 * sorted: see `groupBySection`.
 */
export async function listInfoCards(
  client: RecordLister,
  options: { repo: string; context: string },
): Promise<InfoCard[]> {
  const { repo, context } = options;
  const infoCards: InfoCard[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const response = await client.rpc("com.atproto.repo.listRecords", {
      repo,
      collection: INFO_CARD_COLLECTION,
      limit: PAGE_SIZE,
      cursor,
    });

    for (const record of response.records) {
      const infoCard = parseInfoCard(record);
      if (infoCard !== undefined && infoCard.value.context === context) {
        infoCards.push(infoCard);
      }
    }

    // No cursor: this was the last page.
    if (!response.cursor) return infoCards;

    // A cursor we have seen before would make us read the same pages forever.
    if (seenCursors.has(response.cursor)) {
      throw new Error(
        `The PDS returned the same cursor twice while listing ${INFO_CARD_COLLECTION} in ${repo}`,
      );
    }
    seenCursors.add(response.cursor);
    cursor = response.cursor;
  }

  throw new Error(
    `More than ${MAX_PAGES * PAGE_SIZE} records in ${INFO_CARD_COLLECTION} in ${repo}; stopped reading`,
  );
}
