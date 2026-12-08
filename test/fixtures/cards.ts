// Example info cards for tests (LOFT-167). All data is made up.
//
// `minimal` and `full` are single records for checking fields one by one.
// `exampleEvent` is a realistic set of cards for one event, and
// `invalidRecords` are records that `parseInfoCard` must reject.

import {
  INFO_CARD_COLLECTION,
  type InfoCard,
  type InfoCardRecord,
} from "../../packages/info/index.ts";

export const REPO = "did:plc:example";
export const CID = "bafyreiexample";
export const CONTEXT = "example-event-2027";

/** The at:// URI of an info card in the example repo. */
export function recordUri(rkey: string): string {
  return `at://${REPO}/${INFO_CARD_COLLECTION}/${rkey}`;
}

/** An entry as `com.atproto.repo.listRecords` returns it: `{ uri, cid, value }`. */
export function toEntry(value: unknown, rkey: string) {
  return { uri: recordUri(rkey), cid: CID, value };
}

/** A record with only the required fields. */
export const minimal = {
  $type: INFO_CARD_COLLECTION,
  title: "Getting there",
  context: CONTEXT,
  section: "Venue",
  order: 1,
  createdAt: "2027-01-01T09:00:00.000Z",
} satisfies InfoCardRecord;

/** A record with every field. */
export const full = {
  ...minimal,
  description: "The venue is a ten-minute walk from the station.",
  facts: [{ label: "Address", value: "Storgata 1" }],
  links: [{ label: "Map", url: "https://example.org/map" }],
  audience: ["staff"],
  updatedAt: "2027-01-02T09:00:00.000Z",
} satisfies InfoCardRecord;

function exampleRecord(
  fields: Pick<InfoCardRecord, "title" | "section" | "order"> &
    Partial<InfoCardRecord>,
): InfoCardRecord {
  return {
    $type: INFO_CARD_COLLECTION,
    context: CONTEXT,
    createdAt: "2027-01-01T09:00:00.000Z",
    ...fields,
  };
}

/**
 * Cards for one event, in the order a PDS might return them: not sorted, and
 * with sections mixed. Includes cards for everyone, for staff only, and for
 * coaches or staff.
 */
export const exampleEventRecords: InfoCardRecord[] = [
  exampleRecord({
    title: "Parking",
    section: "Venue",
    order: 2,
    description: "Free parking behind the hall.",
  }),
  exampleRecord({
    title: "Lunch",
    section: "Food",
    order: 1,
    facts: [
      { label: "Time", value: "12:00–13:00" },
      { label: "Where", value: "Cafeteria, 1st floor" },
    ],
  }),
  exampleRecord({
    title: "Address",
    section: "Venue",
    order: 1,
    facts: [{ label: "Address", value: "Storgata 1" }],
    links: [{ label: "Map", url: "https://example.org/map" }],
  }),
  exampleRecord({
    title: "Allergies",
    section: "Food",
    order: 2,
    description: "Tell the kitchen about allergies before Friday.",
    audience: [],
  }),
  exampleRecord({
    title: "Staff meeting",
    section: "Practical",
    order: 1,
    facts: [{ label: "Time", value: "08:00, room 2" }],
    audience: ["staff"],
  }),
  exampleRecord({
    title: "Team sheets",
    section: "Practical",
    order: 2,
    description: "Hand in team sheets at the secretariat.",
    audience: ["coach", "staff"],
  }),
  exampleRecord({
    title: "First aid",
    section: "Practical",
    order: 2,
    facts: [{ label: "Where", value: "Next to the main entrance" }],
  }),
];

/** `exampleEventRecords` as the app gets them back, as `InfoCard`s. */
export const exampleEvent: InfoCard[] = exampleEventRecords.map((value, i) => ({
  uri: recordUri(`card-${i + 1}`),
  cid: CID,
  value,
}));

/** A valid card for another context, which a list for `CONTEXT` must leave out. */
export const otherContextRecord = exampleRecord({
  title: "Getting there",
  section: "Venue",
  order: 1,
  context: "another-event-2027",
});

/** Records that `parseInfoCard` must reject, by what is wrong with them. */
export const invalidRecords: Record<string, unknown> = {
  "another collection": { ...minimal, $type: "app.bsky.feed.post" },
  "title missing": { ...minimal, title: undefined },
  "order not an integer": { ...minimal, order: 1.5 },
  "order as a string": { ...minimal, order: "1" },
  "createdAt not a date": { ...minimal, createdAt: "tomorrow-ish" },
  "javascript link": {
    ...minimal,
    links: [{ label: "Map", url: "javascript:alert(1)" }],
  },
  "http link": {
    ...minimal,
    links: [{ label: "Map", url: "http://example.org/map" }],
  },
  "fact without value": { ...minimal, facts: [{ label: "Address" }] },
  "audience as a string": { ...minimal, audience: "staff" },
  "audience with a number": { ...minimal, audience: ["staff", 1] },
};
