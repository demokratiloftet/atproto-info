import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterByAudience,
  INFO_CARD_COLLECTION,
  type InfoCard,
} from "../packages/info/index.ts";

function card(title: string, audience?: string[]): InfoCard {
  return {
    uri: `at://did:plc:example/${INFO_CARD_COLLECTION}/${title}`,
    value: {
      $type: INFO_CARD_COLLECTION,
      title,
      context: "example-event",
      section: "General",
      order: 1,
      createdAt: "2027-01-01T00:00:00.000Z",
      ...(audience === undefined ? {} : { audience }),
    },
  };
}

const cards = [
  card("missing"),
  card("empty", []),
  card("staff", ["staff"]),
  card("staff-or-member", ["staff", "member"]),
];

function titles(result: InfoCard[]) {
  return result.map((c) => c.value.title);
}

test("cards with missing or empty audience are shown to everyone", () => {
  assert.deepEqual(titles(filterByAudience(cards, [])), ["missing", "empty"]);
});

test("a card is shown when the user has one of its roles", () => {
  assert.deepEqual(titles(filterByAudience(cards, ["member"])), [
    "missing",
    "empty",
    "staff-or-member",
  ]);
});

test("a user with several roles sees each matching card once", () => {
  assert.deepEqual(titles(filterByAudience(cards, ["staff", "member"])), [
    "missing",
    "empty",
    "staff",
    "staff-or-member",
  ]);
});

test("unknown roles see only cards meant for everyone", () => {
  assert.deepEqual(titles(filterByAudience(cards, ["visitor"])), [
    "missing",
    "empty",
  ]);
});

test("roles match exactly, including case", () => {
  assert.deepEqual(titles(filterByAudience(cards, ["Staff"])), [
    "missing",
    "empty",
  ]);
});

test("does not change the input", () => {
  const input = [...cards];
  filterByAudience(input, []);
  assert.deepEqual(input, cards);
});
