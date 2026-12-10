import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  listInfoCards,
  type RecordLister,
} from "../packages/info/server/list.ts";
import { INFO_CARD_COLLECTION } from "../packages/info/index.ts";
import {
  CONTEXT,
  REPO,
  exampleEvent,
  exampleEventRecords,
  invalidRecords,
  minimal,
  otherContextRecord,
  toEntry,
} from "./fixtures/cards.ts";

type ListRecordsParams = Parameters<RecordLister["rpc"]>[1];

// Must match MAX_PAGES and PAGE_SIZE in list.ts.
const MAX_PAGES = 100;
const PAGE_SIZE = 100;

/** The example event as `listRecords` returns it, with the same rkeys as `exampleEvent`. */
const exampleEntries = exampleEventRecords.map((value, i) =>
  toEntry(value, `card-${i + 1}`),
);

/** `count` valid cards for `CONTEXT`, with rkeys that start with `prefix`. */
function manyEntries(count: number, prefix: string) {
  return Array.from({ length: count }, (_, i) =>
    toEntry({ ...minimal, title: `Card ${i + 1}` }, `${prefix}-${i + 1}`),
  );
}

/**
 * A fake client that answers `listRecords` with `pages`, one per call, and
 * remembers what it was called with. Every page but the last has a cursor.
 */
function fakeClient(pages: unknown[][]) {
  const calls: ListRecordsParams[] = [];
  const client: RecordLister = {
    async rpc(_method, params) {
      calls.push(params);
      const index = calls.length - 1;
      const records = pages[index] ?? [];
      return index < pages.length - 1
        ? { records, cursor: `cursor-${index + 1}` }
        : { records };
    },
  };
  return { client, calls };
}

describe("listInfoCards", () => {
  test("returns the cards for the context", async () => {
    const { client } = fakeClient([exampleEntries]);

    const cards = await listInfoCards(client, { repo: REPO, context: CONTEXT });

    assert.deepEqual(cards, exampleEvent);
  });

  test("returns nothing for an empty collection", async () => {
    const { client } = fakeClient([[]]);

    assert.deepEqual(
      await listInfoCards(client, { repo: REPO, context: CONTEXT }),
      [],
    );
  });

  test("leaves out cards for another context", async () => {
    const { client } = fakeClient([
      [...exampleEntries, toEntry(otherContextRecord, "other")],
    ]);

    const cards = await listInfoCards(client, { repo: REPO, context: CONTEXT });

    assert.deepEqual(cards, exampleEvent);
  });

  test("drops invalid records without throwing", async () => {
    const invalidEntries = Object.values(invalidRecords).map((value, i) =>
      toEntry(value, `invalid-${i + 1}`),
    );
    const { client } = fakeClient([
      [...invalidEntries, ...exampleEntries, "not an entry", null],
    ]);

    const cards = await listInfoCards(client, { repo: REPO, context: CONTEXT });

    assert.deepEqual(cards, exampleEvent);
  });

  test("asks for the info card collection in the given repo", async () => {
    const { client, calls } = fakeClient([exampleEntries]);

    await listInfoCards(client, { repo: REPO, context: CONTEXT });

    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.repo, REPO);
    assert.equal(calls[0]?.collection, INFO_CARD_COLLECTION);
    assert.equal(calls[0]?.limit, 100);
    assert.equal(calls[0]?.cursor, undefined);
  });

  describe("pages", () => {
    test("follows the cursor to the next page", async () => {
      const { client, calls } = fakeClient([
        exampleEntries.slice(0, 3),
        exampleEntries.slice(3),
      ]);

      const cards = await listInfoCards(client, {
        repo: REPO,
        context: CONTEXT,
      });

      assert.deepEqual(cards, exampleEvent);
      assert.deepEqual(
        calls.map((call) => call.cursor),
        [undefined, "cursor-1"],
      );
    });

    test("keeps asking for the same repo and collection on every page", async () => {
      const { client, calls } = fakeClient([
        exampleEntries.slice(0, 3),
        exampleEntries.slice(3),
      ]);

      await listInfoCards(client, { repo: REPO, context: CONTEXT });

      for (const call of calls) {
        assert.equal(call.repo, REPO);
        assert.equal(call.collection, INFO_CARD_COLLECTION);
      }
    });

    test("keeps every card on a page, however many there are", async () => {
      const firstPage = manyEntries(25, "first");
      const secondPage = manyEntries(25, "second");
      const { client } = fakeClient([firstPage, secondPage]);

      const cards = await listInfoCards(client, {
        repo: REPO,
        context: CONTEXT,
      });

      assert.equal(cards.length, 50);
    });

    test("stops after the last page, even if it is empty", async () => {
      const { client, calls } = fakeClient([exampleEntries, []]);

      const cards = await listInfoCards(client, {
        repo: REPO,
        context: CONTEXT,
      });

      assert.deepEqual(cards, exampleEvent);
      assert.equal(calls.length, 2);
    });

    test("reads more than 1000 records", async () => {
      const pages = Array.from({ length: 15 }, (_, i) =>
        manyEntries(PAGE_SIZE, `page-${i + 1}`),
      );
      const { client, calls } = fakeClient(pages);

      const cards = await listInfoCards(client, {
        repo: REPO,
        context: CONTEXT,
      });

      assert.equal(calls.length, 15);
      assert.equal(cards.length, 15 * PAGE_SIZE);
    });

    test("finds the cards for the context among many for other contexts", async () => {
      const otherPages = Array.from({ length: 20 }, (_, i) =>
        Array.from({ length: PAGE_SIZE }, (_, j) =>
          toEntry(otherContextRecord, `other-${i + 1}-${j + 1}`),
        ),
      );
      const { client } = fakeClient([...otherPages, exampleEntries]);

      const cards = await listInfoCards(client, {
        repo: REPO,
        context: CONTEXT,
      });

      assert.deepEqual(cards, exampleEvent);
    });

    test(`reads all ${MAX_PAGES} pages when the last one has no cursor`, async () => {
      const pages = Array.from({ length: MAX_PAGES }, (_, i) =>
        manyEntries(1, `page-${i + 1}`),
      );
      const { client, calls } = fakeClient(pages);

      const cards = await listInfoCards(client, {
        repo: REPO,
        context: CONTEXT,
      });

      assert.equal(calls.length, MAX_PAGES);
      assert.equal(cards.length, MAX_PAGES);
    });
  });

  describe("broken PDS", () => {
    test(`throws after ${MAX_PAGES} pages if there is still a cursor`, async () => {
      const calls: ListRecordsParams[] = [];
      const endless: RecordLister = {
        async rpc(_method, params) {
          calls.push(params);
          return {
            records: manyEntries(1, `page-${calls.length}`),
            cursor: `cursor-${calls.length}`,
          };
        },
      };

      await assert.rejects(
        listInfoCards(endless, { repo: REPO, context: CONTEXT }),
        { message: /More than 10000 records/ },
      );
      assert.equal(calls.length, MAX_PAGES);
    });

    test("throws if the PDS returns the same cursor again", async () => {
      // Pages answer with cursors a, b, a: the third would start a loop.
      const cursors = ["a", "b", "a"];
      const calls: ListRecordsParams[] = [];
      const looping: RecordLister = {
        async rpc(_method, params) {
          calls.push(params);
          return {
            records: manyEntries(1, `page-${calls.length}`),
            cursor: cursors[calls.length - 1],
          };
        },
      };

      await assert.rejects(
        listInfoCards(looping, { repo: REPO, context: CONTEXT }),
        { message: /same cursor twice/ },
      );
      assert.equal(calls.length, 3);
    });

    test("treats an empty cursor as the last page", async () => {
      const emptyCursor: RecordLister = {
        async rpc() {
          return { records: exampleEntries, cursor: "" };
        },
      };

      assert.deepEqual(
        await listInfoCards(emptyCursor, { repo: REPO, context: CONTEXT }),
        exampleEvent,
      );
    });
  });

  describe("errors", () => {
    test("lets an error from the client through", async () => {
      const failing: RecordLister = {
        async rpc() {
          throw new Error("PDS refused the request");
        },
      };

      await assert.rejects(
        listInfoCards(failing, { repo: REPO, context: CONTEXT }),
        { message: "PDS refused the request" },
      );
    });

    test("lets an error on a later page through", async () => {
      let call = 0;
      const failsLater: RecordLister = {
        async rpc() {
          call++;
          if (call === 2) throw new Error("PDS refused the request");
          return { records: exampleEntries, cursor: "cursor-1" };
        },
      };

      await assert.rejects(
        listInfoCards(failsLater, { repo: REPO, context: CONTEXT }),
        { message: "PDS refused the request" },
      );
    });
  });
});
