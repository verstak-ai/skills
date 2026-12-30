// The stand answer carries only a checked claim receipt (#9959).
import { isAntigravityClient } from "../shared/clients.ts";
import { type SpawnedFor } from "../shared/spawned-for.ts";
import { claimReceipt } from "./claimseat.ts";
import { harnessName } from "./client.ts";
import { heldKey, standingIdIn } from "./hold.ts";
import { holderGeneration } from "./holdstate.ts";
import { defaultNotice } from "./orchestra-default-words.ts";
import { seatProof } from "./seatproof.ts";
import { skillCatchupNotice } from "./skillcatchup.ts";
import { type JsonRpcMessage } from "./types.ts";

export async function standAnswer(
  msg: JsonRpcMessage,
  lines: string[],
  realm: string,
  basis: SpawnedFor | undefined,
  isError: boolean,
  fresh = false,
): Promise<JsonRpcMessage> {
  const proof = seatProof(heldKey(realm));
  const receipt = basis ? claimReceipt(proof.place ?? {}) : undefined;
  const notice = isError ? null : await skillCatchupNotice();
  // Antigravity hooks bind strictly by seat life standing_id + live holder_gen (#11537).
  const sid = !isError && isAntigravityClient(harnessName()) ? standingIdIn(realm) : null;
  const gen = sid ? holderGeneration() : null;
  const byDefault = isError ? null : defaultNotice(heldKey(realm));
  const out = [
    ...(notice ? [notice] : []),
    ...lines,
    ...(sid && gen ? [`standing: ${sid} hook_generation: ${gen}`] : []),
    ...(byDefault ? [byDefault] : []),
  ];
  return {
    jsonrpc: "2.0",
    id: msg.id,
    result: {
      ...(isError ? { isError: true } : {}),
      ...(isError
        ? {}
        : {
            structuredContent: {
              ...proof,
              fresh,
              ...(basis ? { action: "register", seats: receipt ? [receipt] : [] } : {}),
            },
          }),
      content: [{ type: "text", text: out.join("\n") }],
    },
  };
}
