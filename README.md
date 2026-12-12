# atproto-info

Structured facts about a place or event with role-based visibility.

## Development

After `git clone`, run `pnpm setup` once. It turns on the Git hooks and installs dependencies.

## Installing in an app

The package is not published to a registry. Apps install a built archive, the same way as
`atproto-identity`:

```sh
pnpm run pack
```

This builds `packages/info` from a clean `dist/` and writes `dist/atproto-info-0.1.0.tgz`. Copy
the file into the app's `vendor/` folder and add it to the app's `package.json`:

```json
"atproto-info": "file:vendor/atproto-info-0.1.0.tgz"
```

Commit the archive and the app's lockfile together. To upgrade, pack a new version, replace the
file and run `pnpm install`. The lockfile records the archive's hash, so a replaced file with an
old lockfile fails `pnpm install --frozen-lockfile`.

## Entry points

The package has three entry points, so each side of an app only loads what it needs:

| Import                | Runs                | Contains                                    |
| --------------------- | ------------------- | ------------------------------------------- |
| `atproto-info`        | anywhere            | Types, `filterByAudience`, `groupBySection` |
| `atproto-info/server` | server              | `listInfoCards`, `parseInfoCard`            |
| `atproto-info/client` | browser, with React | `useInfoForContext`                         |

In the source, these are `packages/info/shared/`, `server/` and `client/`. Shared code must not
import from `server/` or `client/`, and `server/` and `client/` must not import from each other.
That keeps React out of the server and server-only code out of the browser.

## Info cards

An info card is one record in the owner's PDS repo, in the collection `INFO_CARD_COLLECTION`.
A card stored in the PDS looks like this:

```json
{
  "$type": "no.demokratiloftet.info.card",
  "context": "example-event-2027",
  "section": "Venue",
  "order": 1,
  "title": "Getting there",
  "description": "The venue is a ten-minute walk from the station.",
  "facts": [{ "label": "Address", "value": "Storgata 1" }],
  "links": [{ "label": "Map", "url": "https://example.org/map" }],
  "audience": [],
  "createdAt": "2027-01-01T09:00:00.000Z"
}
```

- `context` picks out which place or event the card belongs to. The app chooses the value.
- `section` groups cards under a heading. `order` sorts cards within a section: an integer,
  lower first, ties sorted by title. Which order the sections themselves come in is up to the app.
- `description`, `facts`, `links`, `audience` and `updatedAt` are optional.
- `audience` controls who the card is shown to. See [Role-based visibility](#role-based-visibility).

The full field descriptions are in [`packages/info/shared/types.ts`](packages/info/shared/types.ts).
The app gets each card back as `InfoCard`: `{ uri, cid, value }`, where `uri` is the record's `at://`
address, `cid` is the record's content hash, and `value` is the record above.

**The collection name is a placeholder** until the project decides its Lexicon root. Changing it
is a breaking change: cards written to the old collection are no longer read.

## Reading records

```ts
import { createAtprotoClient } from "atproto-client";
import { listInfoCards } from "atproto-info/server";

const client = createAtprotoClient({ url: pdsUrl });
const cards = await listInfoCards(client, {
  repo,
  context: "example-event-2027",
});
```

`listInfoCards` returns the valid cards for `context` in `repo`, unsorted. The app passes in
its own AT Protocol client, so atproto-info does not depend on atproto-client: anything with a
matching `rpc` method fits (see `RecordLister`), which also makes it easy to pass a fake in tests.

**It reads the whole collection.** `com.atproto.repo.listRecords` cannot filter by `context`, so
`listInfoCards` reads every info card in the repo, a page at a time, and keeps the ones for
`context`. The cost grows with all the cards in the repo, not just the ones for one event:

- Cache the result in the app, for example for a minute per context, rather than calling
  `listInfoCards` on every request.
- Deleting the cards for past events keeps the collection small.
- If a repo grows too large for this, the way forward is an index that stores cards by
  `context` as they are written. One record per card is what such an index reads, so the data
  does not need to change.

It never returns some of the cards and leaves the rest out. It throws if the client fails (for
example if the PDS cannot be reached), if the PDS returns a cursor it has returned before, or if
the collection holds more than 10 000 records.

### Checking a single record

```ts
import { parseInfoCard } from "atproto-info/server";

// `entry` is one item from `com.atproto.repo.listRecords`: `{ uri, cid, value }`.
const card = parseInfoCard(entry); // InfoCard, or undefined if it is not a valid card
```

`listInfoCards` uses this for every record. Anyone can write anything to their own PDS repo, so
`parseInfoCard` checks every field and rejects the whole card if anything is wrong. It does not
throw. Among other things it rejects:

- a record from another collection, or with a required field missing or of the wrong type
- an `order` that is not an integer, and dates that cannot be parsed
- links that are not `https:`, so a card cannot contain a `javascript:` link
- an `audience` that is not a list of strings, so a malformed card is hidden rather than shown
  to everyone

The returned card is a new object with only the known fields.

## Sections

```ts
import { groupBySection } from "atproto-info";

const sectionOrder = ["Venue", "Food"];

for (const { section, cards: sectionCards } of groupBySection(
  cards,
  sectionOrder,
)) {
  // a heading for `section`, then its cards
}
```

`groupBySection` returns `{ section, cards }[]`. Sections listed in the optional `sectionOrder`
come first, in that order; the rest follow in the order they first appear in the list. A PDS
returns records by when they were created, so pass `sectionOrder` to control the order of the
headings. Within a section, cards are sorted by `order`, lowest first, and cards with the same
`order` by title.

## Role-based visibility

```ts
import { filterByAudience } from "atproto-info";

// `hasRole` answers "does the current user have this role?",
// for example from atproto-roles-client.
const visible = filterByAudience(cards, hasRole);
```

Each card has an optional `audience`: a list of role names. A card with a missing or empty
`audience` is shown to everyone. Otherwise it is shown only to users with at least one of those
roles. `filterByAudience` asks `hasRole` about each role in the card's `audience`, so the app's
`hasRole` decides what counts as a match (for example whether case matters).

Cards are filtered by audience in the browser, in `useInfoForContext`. The server returns all cards for a context. This is because filtering in this case is only a presentation issue, as all info cards are public records on the owner's PDS, so hiding a card on the server would not make it private. Roles are also already known in the browser from `atproto-roles-client`. Filtering on the server would require the server to verify users' attestations as well, duplicating the work. This approach also makes handling caching and testing simpler.

The library does not know what the roles mean or where they come from. The app works out the
current user's roles (for example from signed role attestations) and passes in a `hasRole`
check. An app that has a list of roles can pass `(role) => roles.includes(role)`.

**This is not access control.** It decides what the app shows, not who can read the data.
Records in a PDS repo can be read by anyone, so do not put private information on a card.

## Showing cards in React

```tsx
import { useInfoForContext, type LoadInfoCards } from "atproto-info/client";

// The app knows its own API, so it fetches the cards itself.
const load: LoadInfoCards = async (context, signal) => {
  const url = `/api/info?context=${encodeURIComponent(context)}`;
  const response = await fetch(url, { signal });
  if (!response.ok)
    throw new Error(`Could not load info cards: ${response.status}`);
  return response.json();
};

function Info({ context }: { context: string }) {
  const { sections, loading, error } = useInfoForContext(context, {
    load,
    hasRole,
    sectionOrder: ["Venue", "Food"],
  });
  // ...
}
```

`useInfoForContext` returns the cards the current user should see, filtered with
`filterByAudience` and grouped with `groupBySection`, plus `loading` and `error`.

- `load` is called when the hook first runs and again only when `context` changes. Pass
  `signal` on to `fetch`: the request is aborted when `context` changes or the component goes
  away, and its answer is ignored.
- When `hasRole` or `sectionOrder` change, the cards are filtered and grouped again without
  calling `load`. Passing new functions or arrays on every render is fine, but a stable
  `hasRole` (for example from `useCallback`) avoids grouping the cards again on each render.
- `loading` is true until `load` has answered for the current `context`. `error` is what
  `load` failed with, or `undefined`.

React is an optional peer dependency (`>=18`): only apps that import `atproto-info/client` need
it.
