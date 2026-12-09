import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInfoCard } from "../packages/info/server/parse.ts";
import {
  CID as cid,
  exampleEventRecords,
  full,
  invalidRecords,
  minimal,
  recordUri,
  toEntry,
} from "./fixtures/cards.ts";

const uri = recordUri("getting-there");

function entry(value: unknown) {
  return toEntry(value, "getting-there");
}

// Shorthand: the minimal record with some fields replaced.
function withFields(fields: Record<string, unknown>) {
  return entry({ ...minimal, ...fields });
}

test("accepts a card with only the required fields", () => {
  assert.deepEqual(parseInfoCard(entry(minimal)), { uri, cid, value: minimal });
});

test("accepts a card with every field", () => {
  assert.deepEqual(parseInfoCard(entry(full)), { uri, cid, value: full });
});

test("accepts every card in the example event", () => {
  for (const record of exampleEventRecords) {
    assert.deepEqual(
      parseInfoCard(entry(record)),
      { uri, cid, value: record },
      record.title,
    );
  }
});

test("rejects every invalid example record", () => {
  for (const [problem, record] of Object.entries(invalidRecords)) {
    assert.equal(parseInfoCard(entry(record)), undefined, problem);
  }
});

test("rejects values that are not records", () => {
  for (const value of [undefined, null, "card", 1, [], [minimal]]) {
    assert.equal(parseInfoCard(entry(value)), undefined, String(value));
  }
});

test("rejects an entry without a string uri", () => {
  assert.equal(parseInfoCard({ cid, value: minimal }), undefined);
  assert.equal(parseInfoCard({ uri: 1, cid, value: minimal }), undefined);
});

// `listRecords` always returns a cid, so an entry without one is not from a PDS.
test("rejects an entry without a string cid", () => {
  assert.equal(parseInfoCard({ uri, value: minimal }), undefined);
  for (const badCid of [null, 1, {}]) {
    assert.equal(
      parseInfoCard({ uri, cid: badCid, value: minimal }),
      undefined,
      String(badCid),
    );
  }
});

test("keeps the cid from the entry, not from the record", () => {
  const result = parseInfoCard(entry({ ...minimal, cid: "from-record" }));
  assert.equal(result?.cid, cid);
  assert.equal("cid" in (result?.value ?? {}), false);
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
  assert.deepEqual(result, { uri, cid, value: full });
});

test("does not change the input", () => {
  const input = entry(structuredClone(full));
  parseInfoCard(input);
  assert.deepEqual(input, entry(full));
});
