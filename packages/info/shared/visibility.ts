import type { InfoCard } from "./types.ts";

/**
 * Returns the cards the current user should see.
 *
 * A card with a missing or empty `audience` is shown to everyone. Otherwise it is
 * shown only if `hasRole` returns true for at least one of the roles in `audience`.
 *
 * This decides what the app shows, not who can read the data: records in a PDS
 * repo can be read by anyone. The library does not know what the roles mean;
 * the app's `hasRole` decides whether the current user has a role.
 */
export function filterByAudience(
  cards: readonly InfoCard[],
  hasRole: (role: string) => boolean,
): InfoCard[] {
  return cards.filter(({ value: { audience } }) => {
    if (audience === undefined || audience.length === 0) return true;
    return audience.some((role) => hasRole(role));
  });
}
