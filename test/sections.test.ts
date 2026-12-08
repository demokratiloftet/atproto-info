import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groupBySection,
  INFO_CARD_COLLECTION,
  type InfoCard,
  type InfoSection,
} from "../packages/info/index.ts";
import { exampleEvent } from "./fixtures/cards.ts";

function card(title: string, section: string, order: number): InfoCard {
  return {
    uri: `at://did:plc:example/${INFO_CARD_COLLECTION}/${title}`,
    value: {
      $type: INFO_CARD_COLLECTION,
      title,
      context: "example-event",
      section,
      order,
      createdAt: "2027-01-01T00:00:00.000Z",
    },
  };
}

// Section names with the titles of their cards, in order.
function titles(sections: InfoSection[]) {
  return sections.map(({ section, cards }) => [
    section,
    cards.map((c) => c.value.title),
  ]);
}

test("returns no sections for no cards", () => {
  assert.deepEqual(groupBySection([]), []);
});

test("keeps sections in the order they first appear", () => {
  const cards = [
    card("Address", "Venue", 1),
    card("Lunch", "Food", 1),
    card("Parking", "Venue", 2),
    card("Contact", "Practical", 1),
    card("Dinner", "Food", 2),
  ];
  assert.deepEqual(titles(groupBySection(cards)), [
    ["Venue", ["Address", "Parking"]],
    ["Food", ["Lunch", "Dinner"]],
    ["Practical", ["Contact"]],
  ]);
});

test("sorts cards in a section by order, lowest first", () => {
  const cards = [
    card("Third", "Venue", 3),
    card("First", "Venue", -1),
    card("Second", "Venue", 2),
  ];
  assert.deepEqual(titles(groupBySection(cards)), [
    ["Venue", ["First", "Second", "Third"]],
  ]);
});

test("sorts cards with the same order by title", () => {
  const cards = [
    card("Parking", "Venue", 1),
    card("Address", "Venue", 1),
    card("Map", "Venue", 0),
  ];
  assert.deepEqual(titles(groupBySection(cards)), [
    ["Venue", ["Map", "Address", "Parking"]],
  ]);
});

test("does not change the input", () => {
  const cards = [card("B", "Venue", 2), card("A", "Venue", 1)];
  const input = [...cards];
  groupBySection(input);
  assert.deepEqual(input, cards);
});

test("groups the example event", () => {
  assert.deepEqual(titles(groupBySection(exampleEvent)), [
    ["Venue", ["Address", "Parking"]],
    ["Food", ["Lunch", "Allergies"]],
    ["Practical", ["Staff meeting", "First aid", "Team sheets"]],
  ]);
});
