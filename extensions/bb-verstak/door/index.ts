// The door of a host to the core (graph @nks/nks-dev, #14570): it finds the core, downloads the
// fresh release's file when there is none, runs its `install` and `login` and says what came of
// it. Nothing here knows the host's SDK.
export { Door } from "./door.ts";
export type { DoorEvent } from "./events.ts";
export type { Outcome } from "./install.ts";
export { Login, type LoginState } from "./login.ts";
export { findNode, look, type CoreLook, type NodeLook } from "./look.ts";
export type { Answer, DoorMemory } from "./memory.ts";
export { envName, homeCore, NODE_MIN, PRODUCT, TITLE, type Lang } from "./product.ts";
