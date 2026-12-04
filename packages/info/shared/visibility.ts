import type { InfoCard } from "./types.ts";

/**
 * Returns the cards a user with the given roles should see.
 *
 * A card with a missing or empty `audience` is shown to everyone. Otherwise it is
 * shown only if the user has at least one of the roles in `audience`.
 *
 * This decides what the app shows, not who can read the data: records in a PDS
 * repo can be read by anyone. The library does not know what the roles mean;
 * the app decides which roles the current user has.
 */
export function filterByAudience(
  cards: readonly InfoCard[],
  roles: readonly string[],
): InfoCard[] {
  return cards.filter(({ value: { audience } }) => {
    if (audience === undefined || audience.length === 0) return true;
    return audience.some((role) => roles.includes(role));
  });
}
