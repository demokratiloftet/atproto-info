# atproto-info

Structured facts about a place or event with role-based visibility.

## Development

After `git clone`, run `pnpm setup` once. It turns on the Git hooks and installs dependencies.

## Entry points

The package has three entry points, so each side of an app only loads what it needs:

| Import                | Runs                | Contains                                      |
| --------------------- | ------------------- | --------------------------------------------- |
| `atproto-info`        | anywhere            | Types, `filterByAudience`                     |
| `atproto-info/server` | server              | Reading cards from a PDS (coming in v0.1)     |
| `atproto-info/client` | browser, with React | React hook for showing cards (coming in v0.1) |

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
The app gets each card back as `InfoCard`: `{ uri, value }`, where `uri` is the record's `at://`
address and `value` is the record above.

**The collection name is a placeholder** until the project decides its Lexicon root. Changing it
is a breaking change: cards written to the old collection are no longer read.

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
