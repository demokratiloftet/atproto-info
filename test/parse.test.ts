import { test } from "node:test";
import assert from "node:assert/strict";
import { INFO_CARD_COLLECTION } from "../packages/info/index.ts";
import { parseInfoCard } from "../packages/info/server/parse.ts";

const uri = `at://did:plc:example/${INFO_CARD_COLLECTION}/getting-there`;

// A record with only the required fields.
const minimal = {
  $type: INFO_CARD_COLLECTION,
  title: "Getting there",
  context: "example-event-2027",
  section: "Venue",
  order: 1,
  createdAt: "2027-01-01T09:00:00.000Z",
};

// A record with every field.
const full = {
  ...minimal,
  description: "The venue is a ten-minute walk from the station.",
  facts: [{ label: "Address", value: "Storgata 1" }],
  links: [{ label: "Map", url: "https://example.org/map" }],
  audience: ["staff"],
  updatedAt: "2027-01-02T09:00:00.000Z",
};

// An entry as `com.atproto.repo.listRecords` returns it.
function entry(value: unknown) {
  return { uri, cid: "bafyexample", value };
}

// Shorthand: the minimal record with some fields replaced.
function withFields(fields: Record<string, unknown>) {
  return entry({ ...minimal, ...fields });
}

test("accepts a card with only the required fields", () => {
  assert.deepEqual(parseInfoCard(entry(minimal)), { uri, value: minimal });
});

test("accepts a card with every field", () => {
  assert.deepEqual(parseInfoCard(entry(full)), { uri, value: full });
});

test("rejects values that are not records", () => {
  for (const value of [undefined, null, "card", 1, [], [minimal]]) {
    assert.equal(parseInfoCard(entry(value)), undefined, String(value));
  }
});

test("rejects an entry without a string uri", () => {
  assert.equal(parseInfoCard({ value: minimal }), undefined);
  assert.equal(parseInfoCard({ uri: 1, value: minimal }), undefined);
});

test("rejects a record from another collection", () => {
  assert.equal(
    parseInfoCard(withFields({ $type: "app.bsky.feed.post" })),
    undefined,
  );
});

test("rejects a record with a required field missing", () => {
  for (const field of Object.keys(minimal) as (keyof typeof minimal)[]) {
    const { [field]: _removed, ...rest } = minimal;
    assert.equal(parseInfoCard(entry(rest)), undefined, field);
  }
});

test("rejects required string fields of the wrong type", () => {
  for (const field of ["title", "context", "section"]) {
    assert.equal(parseInfoCard(withFields({ [field]: 1 })), undefined, field);
  }
});

test("rejects an order that is not an integer", () => {
  for (const order of [1.5, "1", NaN, Infinity]) {
    assert.equal(
      parseInfoCard(withFields({ order })),
      undefined,
      String(order),
    );
  }
});

test("rejects dates that cannot be parsed", () => {
  assert.equal(
    parseInfoCard(withFields({ createdAt: "not a date" })),
    undefined,
  );
  assert.equal(
    parseInfoCard(withFields({ updatedAt: "not a date" })),
    undefined,
  );
  assert.equal(parseInfoCard(withFields({ updatedAt: 1 })), undefined);
});

test("rejects a description that is not a string", () => {
  assert.equal(parseInfoCard(withFields({ description: 1 })), undefined);
});

test("rejects malformed facts", () => {
  for (const facts of [
    "Address: Storgata 1",
    [null],
    [{ label: "Address" }],
    [{ label: "Address", value: 1 }],
  ]) {
    assert.equal(
      parseInfoCard(withFields({ facts })),
      undefined,
      JSON.stringify(facts),
    );
  }
});

test("rejects malformed links", () => {
  for (const links of [
    "https://example.org",
    [null],
    [{ label: "Map" }],
    [{ label: "Map", url: "not a url" }],
  ]) {
    assert.equal(
      parseInfoCard(withFields({ links })),
      undefined,
      JSON.stringify(links),
    );
  }
});

test("rejects links that are not https", () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "http://example.org/map",
  ]) {
    assert.equal(
      parseInfoCard(withFields({ links: [{ label: "Map", url }] })),
      undefined,
      url,
    );
  }
});

// A malformed audience must hide the card, not show it to everyone.
test("rejects a malformed audience", () => {
  for (const audience of ["", "staff", null, [1], ["staff", 1]]) {
    assert.equal(
      parseInfoCard(withFields({ audience })),
      undefined,
      JSON.stringify(audience),
    );
  }
});

test("leaves out fields that are not part of a card", () => {
  const result = parseInfoCard(
    entry({
      ...full,
      extra: "not part of a card",
      facts: [{ label: "Address", value: "Storgata 1", extra: 1 }],
      links: [{ label: "Map", url: "https://example.org/map", extra: 1 }],
    }),
  );
  assert.deepEqual(result, { uri, value: full });
});

test("does not change the input", () => {
  const input = entry(structuredClone(full));
  parseInfoCard(input);
  assert.deepEqual(input, entry(full));
});
