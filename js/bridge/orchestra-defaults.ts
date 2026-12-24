// What a launcher description says when the bridge writes it by itself (graph @nks/nks-dev, nodes
// #14646, #10096): the one table of its values. Every offer names its careful mode itself (#14655):
// a launch that names none takes the person's own settings, and those may confirm nothing. So a
// harness absent from its adapter's row is not offered by default: `orca agent launch` carries no
// mode at all, and OpenCode under it runs by the person's config; pi has no confirmations and bb
// knows only its full mode; agy outside bb rises only with them skipped. The person describes
// those themselves.
import type { Adapter } from "./orchestra-launcher-types.ts";

/** The reserved model of an offer: the harness takes its own, the launch names none. */
export const DEFAULT_MODEL = "default";

export const LAUNCHER_DEFAULTS: {
  limit: number;
  models: string[];
  /** adapter → harness → the offer's own keys beside its models. */
  offers: Record<Adapter, Record<string, Record<string, string>>>;
} = {
  limit: 3,
  models: [DEFAULT_MODEL],
  offers: {
    bb: {
      opencode: { permission_mode: "accept-edits" },
      agy: { permission_mode: "accept-edits" },
      claude: { permission_mode: "auto" },
      codex: { permission_mode: "auto" },
    },
    orca: {},
    bridge: {
      claude: { permission_mode: "acceptEdits" },
      codex: { sandbox: "workspace-write" },
      dsh: { permission_mode: "workspace-write" },
    },
  },
};

/** The launch's model flag; none for the harness's own model. */
export const modelFlag = (model: string, flag = "--model"): string[] =>
  model === DEFAULT_MODEL ? [] : [flag, model];
