import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  filterByAudience,
  groupBySection,
  INFO_CARD_COLLECTION,
  type InfoCard,
  type InfoSection,
} from "../packages/info/index.ts";
import { visibleSections } from "../packages/info/shared/sections.ts";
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

describe("sectionOrder", () => {
  // Sections in order of first appearance: Food, Venue, Practical.
  const cards = [
    card("Lunch", "Food", 1),
    card("Parking", "Venue", 2),
    card("Staff meeting", "Practical", 1),
    card("Address", "Venue", 1),
  ];

  // Only the section names, in order.
  function sectionNames(sections: InfoSection[]) {
    return sections.map(({ section }) => section);
  }

  test("puts listed sections first, in the listed order", () => {
    assert.deepEqual(
      sectionNames(groupBySection(cards, ["Practical", "Venue", "Food"])),
      ["Practical", "Venue", "Food"],
    );
  });

  test("puts sections that are not listed after, in the order they first appear", () => {
    assert.deepEqual(sectionNames(groupBySection(cards, ["Venue"])), [
      "Venue",
      "Food",
      "Practical",
    ]);
  });

  test("skips listed sections that have no cards", () => {
    assert.deepEqual(
      sectionNames(groupBySection(cards, ["Parking", "Venue", "Contact"])),
      ["Venue", "Food", "Practical"],
    );
  });

  test("shows a section once when it is listed twice", () => {
    assert.deepEqual(
      sectionNames(groupBySection(cards, ["Venue", "Food", "Venue"])),
      ["Venue", "Food", "Practical"],
    );
  });

  test("an empty list gives the same result as no list", () => {
    assert.deepEqual(groupBySection(cards, []), groupBySection(cards));
  });

  test("matches section names exactly", () => {
    assert.deepEqual(sectionNames(groupBySection(cards, ["venue"])), [
      "Food",
      "Venue",
      "Practical",
    ]);
  });

  test("still sorts the cards within each section", () => {
    assert.deepEqual(titles(groupBySection(cards, ["Venue"])), [
      ["Venue", ["Address", "Parking"]],
      ["Food", ["Lunch"]],
      ["Practical", ["Staff meeting"]],
    ]);
  });

  test("does not change sectionOrder", () => {
    const sectionOrder = Object.freeze(["Practical", "Venue"]);
    groupBySection(cards, sectionOrder);
    assert.deepEqual(sectionOrder, ["Practical", "Venue"]);
  });

  test("orders the example event", () => {
    assert.deepEqual(
      sectionNames(groupBySection(exampleEvent, ["Practical", "Venue"])),
      ["Practical", "Venue", "Food"],
    );
  });
});

describe("visibleSections", () => {
  // A user who has exactly these roles.
  function hasRoles(...roles: string[]) {
    return (role: string) => roles.includes(role);
  }

  test("a visitor sees only cards for everyone", () => {
    assert.deepEqual(titles(visibleSections(exampleEvent, hasRoles())), [
      ["Venue", ["Address", "Parking"]],
      ["Food", ["Lunch", "Allergies"]],
      ["Practical", ["First aid"]],
    ]);
  });

  test("a coach also sees the cards for coaches", () => {
    assert.deepEqual(titles(visibleSections(exampleEvent, hasRoles("coach"))), [
      ["Venue", ["Address", "Parking"]],
      ["Food", ["Lunch", "Allergies"]],
      ["Practical", ["First aid", "Team sheets"]],
    ]);
  });

  test("leaves out a section when all its cards are hidden", () => {
    const cards = [
      card("Lunch", "Food", 1),
      withAudience(card("Staff meeting", "Staff", 1), ["staff"]),
    ];
    assert.deepEqual(titles(visibleSections(cards, hasRoles())), [
      ["Food", ["Lunch"]],
    ]);
  });

  test("passes sectionOrder on", () => {
    assert.deepEqual(
      visibleSections(exampleEvent, hasRoles(), ["Practical", "Venue"]).map(
        ({ section }) => section,
      ),
      ["Practical", "Venue", "Food"],
    );
  });

  test("is filterByAudience followed by groupBySection", () => {
    const hasRole = hasRoles("staff");
    const order = ["Food"];
    assert.deepEqual(
      visibleSections(exampleEvent, hasRole, order),
      groupBySection(filterByAudience(exampleEvent, hasRole), order),
    );
  });

  test("does not change the input", () => {
    const input = [...exampleEvent];
    visibleSections(input, hasRoles("coach"), ["Practical"]);
    assert.deepEqual(input, exampleEvent);
  });
});

function withAudience(c: InfoCard, audience: string[]): InfoCard {
  return { ...c, value: { ...c.value, audience } };
}
