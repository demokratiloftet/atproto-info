import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterByAudience,
  INFO_CARD_COLLECTION,
  type InfoCard,
} from "../packages/info/index.ts";
import { exampleEvent } from "./fixtures/cards.ts";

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

// A user who has exactly these roles.
function hasRoles(...roles: string[]) {
  return (role: string) => roles.includes(role);
}

test("cards with missing or empty audience are shown to everyone", () => {
  assert.deepEqual(titles(filterByAudience(cards, hasRoles())), [
    "missing",
    "empty",
  ]);
});

test("a card is shown when the user has one of its roles", () => {
  assert.deepEqual(titles(filterByAudience(cards, hasRoles("member"))), [
    "missing",
    "empty",
    "staff-or-member",
  ]);
});

test("a user with several roles sees each matching card once", () => {
  assert.deepEqual(
    titles(filterByAudience(cards, hasRoles("staff", "member"))),
    ["missing", "empty", "staff", "staff-or-member"],
  );
});

test("unknown roles see only cards meant for everyone", () => {
  assert.deepEqual(titles(filterByAudience(cards, hasRoles("visitor"))), [
    "missing",
    "empty",
  ]);
});

test("asks hasRole about the roles in each card's audience", () => {
  const asked: string[] = [];
  filterByAudience(cards, (role) => {
    asked.push(role);
    return false;
  });
  assert.deepEqual(asked, ["staff", "staff", "member"]);
});

test("does not change the input", () => {
  const input = [...cards];
  filterByAudience(input, hasRoles());
  assert.deepEqual(input, cards);
});

test("the example event, for a coach and for a visitor", () => {
  assert.deepEqual(titles(filterByAudience(exampleEvent, hasRoles("coach"))), [
    "Parking",
    "Lunch",
    "Address",
    "Allergies",
    "Team sheets",
    "First aid",
  ]);
  assert.deepEqual(titles(filterByAudience(exampleEvent, hasRoles())), [
    "Parking",
    "Lunch",
    "Address",
    "Allergies",
    "First aid",
  ]);
});
