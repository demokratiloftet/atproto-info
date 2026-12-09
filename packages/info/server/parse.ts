import {
  INFO_CARD_COLLECTION,
  type InfoCard,
  type InfoCardRecord,
  type InfoFact,
  type InfoLink,
} from "../shared/types.ts";

/**
 * Checks one entry from `com.atproto.repo.listRecords` (`{ uri, cid, value }`)
 * and returns it as an `InfoCard`, or `undefined` if it is not a valid card.
 *
 * Records in a PDS can contain anything, so every field is checked. Anything
 * unexpected rejects the whole card. The returned card is a new object with
 * only the known fields.
 */
export function parseInfoCard(entry: unknown): InfoCard | undefined {
  if (!isObject(entry)) return undefined;
  const { uri, cid, value: record } = entry;
  if (typeof uri !== "string" || typeof cid !== "string" || !isObject(record))
    return undefined;

  const {
    $type,
    title,
    context,
    section,
    order,
    description,
    facts,
    links,
    audience,
    createdAt,
    updatedAt,
  } = record;

  if (
    $type !== INFO_CARD_COLLECTION ||
    typeof title !== "string" ||
    typeof context !== "string" ||
    typeof section !== "string" ||
    typeof order !== "number" ||
    !Number.isInteger(order) ||
    !isDate(createdAt)
  )
    return undefined;

  if (updatedAt !== undefined && !isDate(updatedAt)) return undefined;
  if (description !== undefined && typeof description !== "string")
    return undefined;
  if (facts !== undefined && !isArrayOf(facts, isFact)) return undefined;
  if (links !== undefined && !isArrayOf(links, isLink)) return undefined;
  if (audience !== undefined && !isArrayOf(audience, isString))
    return undefined;

  // Optional fields are only added when they are present, so a card without
  // them has no keys set to `undefined`.
  const card: InfoCardRecord = {
    $type,
    title,
    context,
    section,
    order,
    createdAt,
    ...(description !== undefined && { description }),
    ...(facts !== undefined && {
      facts: facts.map(({ label, value }) => ({ label, value })),
    }),
    ...(links !== undefined && {
      links: links.map(({ label, url }) => ({ label, url })),
    }),
    ...(audience !== undefined && { audience: [...audience] }),
    ...(updatedAt !== undefined && { updatedAt }),
  };

  return { uri, cid, value: card };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isArrayOf<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
): value is T[] {
  return Array.isArray(value) && value.every(isItem);
}

/** A string that `Date.parse` can read. */
function isDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isFact(value: unknown): value is InfoFact {
  return (
    isObject(value) &&
    typeof value.label === "string" &&
    typeof value.value === "string"
  );
}

/** Only `https:` links, so a card cannot contain `javascript:` or other unsafe links. */
function isLink(value: unknown): value is InfoLink {
  return (
    isObject(value) &&
    typeof value.label === "string" &&
    typeof value.url === "string" &&
    URL.parse(value.url)?.protocol === "https:"
  );
}
