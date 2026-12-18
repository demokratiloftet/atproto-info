// Server entry point (`atproto-info/server`): code that reads from a PDS.
// Must not import React or anything from `../client/`.
//
// Caching: the library ships raw list operations. Apps that need caching
// should layer their own strategy (e.g., @tanstack/query-core with
// `invalidateQueries()` on publish) rather than rely on a library-level
// TTL — staleness without invalidation is an app-level bug, not a toolkit
// policy to inherit.
export { parseInfoCard } from "./parse.ts";
export { listInfoCards, type RecordLister } from "./list.ts";
