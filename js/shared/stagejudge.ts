// The stage of work a tool call opens (graph @nks/nks-dev, nodes #14574, #14597), told by the call's
// form before it runs; ritualjudge.ts judges a push or a merge by its outcome after. The start, the
// verification and the end of the work are no tool calls of the agent and are not told here.
import { tool } from "../delivery/protocol.ts";
import type { Stage } from "../delivery/stages.ts";
import { gitCommand, program } from "./gitcommand.ts";
import { segments } from "./ritualsegments.ts";
import { parsePushArgs, toTrunk, words } from "./trunkpush.ts";

const SHELL = new Set(["Bash", "bash", "shell", "exec_command", "shell_command", "run_command"]);
const EDIT = new Set([
  "Write",
  "Edit",
  "MultiEdit",
  "NotebookEdit",
  "write_file",
  "edit_file",
  "write_to_file",
  "replace_file_content",
  "multi_replace_file_content",
  "edit_notebook",
  "write",
  "edit",
  "patch",
  "apply_patch",
]);
const SUBAGENT = new Set(["Agent", "Task", "subagent", "task"]);

const FORGE = /^(?:gh|fj) (pr|release) (create|merge)(?=\s|$)/;

/** One command of a chain: the stage it opens, if any. */
function ofCommand(text: string, cwd: string | null): Stage | null {
  const command = program(text);
  const forge = FORGE.exec(command);
  const git = forge ? null : gitCommand(command);
  const args = forge ? command.slice(forge[0].length) : git?.args;
  if (args === undefined) return null;
  const ws = words(args);
  const has = (...flags: string[]): boolean => ws.some((w) => flags.includes(w));
  if (has("-h", "--help")) return null;
  if (forge) {
    if (forge[1] === "release") return forge[2] === "create" ? "merge" : null;
    if (forge[2] === "create") return "push";
    return has("--disable-auto") ? null : "merge";
  }
  switch (git?.sub) {
    case "push": {
      const push = parsePushArgs(args);
      if (push.deleteOnly || has("-n", "--dry-run")) return null;
      return push.tagOnly === "tag" || toTrunk([args], "", cwd) ? "merge" : "push";
    }
    case "checkout":
      return has("-b", "-B") ? "branch" : null;
    case "switch":
      return has("-c", "-C", "--create", "--force-create") ? "branch" : null;
    case "worktree":
      return ws[0] === "add" ? "branch" : null;
    case "branch":
      // A name alone creates; any other flag of `git branch` lists, renames or deletes.
      return ws.length > 0 &&
        ws.every((w) => !w.startsWith("-") || /^(?:-f|--force|-t|--track)$/.test(w))
        ? "branch"
        : null;
    default:
      return null;
  }
}

/** The stages the call opens, in the order of its commands, each once. */
export function stagesOfCall(
  name: string,
  input: Record<string, unknown> | undefined,
  cwd: string | null,
): Stage[] {
  const i = input ?? {};
  if (EDIT.has(name)) return ["edit"];
  if (SUBAGENT.has(name)) return ["subagent"];
  if (name === tool("case")) return i.action === "ask" ? ["human"] : [];
  // A receiver — a person's address without a seat's name — carries the word to the human; of a role
  // and of a card's addressee the bridge judges by the role's kind (bridge/humanrole.ts).
  if (name === tool("channel"))
    return i.action === "send" && (i.karta || /^@[^:\s]+$/.test(String(i.standing ?? "")))
      ? ["human"]
      : [];
  if (!SHELL.has(name)) return [];
  const command = String(i.command ?? i.cmd ?? i.CommandLine ?? "");
  if (!/\b(?:git|gh|fj)\b/.test(command)) return [];
  const found = segments(command).flatMap((s) => ofCommand(s.text.trimEnd(), cwd) ?? []);
  return [...new Set(found)];
}
