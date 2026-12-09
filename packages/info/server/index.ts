// Server entry point (`atproto-info/server`): code that reads from a PDS.
// Must not import React or anything from `../client/`.
// LOFT-164 adds `listInfoCards` here.
export { parseInfoCard } from "./parse.ts";
