// Shared entry point (`atproto-info`): types and pure functions that run
// anywhere, on the server and in the browser. No React, no server-only code.
export * from "./shared/types.ts";
export * from "./shared/visibility.ts";
export { groupBySection, type InfoSection } from "./shared/sections.ts";
