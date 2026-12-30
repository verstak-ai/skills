#!/usr/bin/env node
// Generate the flat home/ catalogue from skills/verstak/: the door as
// home/verstak, every method but product-roadmap as home/<method>, and the
// references and templates those point to as home/<file stem>.
//
// The verstak.ai conversation home reads a flat catalogue (SKILLS_SUBDIR=home):
// <name>/SKILL.md with a `name` and a one-line `description`, and load_skill
// returns that one file by name — it reads no other file. So each copy gets
// frontmatter and every pointer into the rest of the skill becomes a name
// load_skill can open (`methods/X.md`, `references/X.md`, `templates/X.md` →
// **X**, a reference or template `X`, the door `verstak`), or is rewritten where the home has no such
// thing; every tool it names must be on the surface snapshot. home/ sits
// outside skills/ so plugin auto-discovery never ships it as a second set of
// skills.
//
// Usage: node scripts/build-home.mjs          write home/
//        node scripts/build-home.mjs --check  fail if home/ differs from source
//
// Every rewrite must match exactly once: a source edit that moves a pointer
// fails the build here instead of shipping a dangling one.
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const methodsDir = join(root, "skills", "verstak", "methods");
const referencesDir = join(root, "skills", "verstak", "references");
const homeDir = join(root, "home");
const surfaceTools = new Set(
  JSON.parse(readFileSync(join(root, "fixtures", "surface.json"), "utf8"))
    .tools,
);
// The delivery's own status tool and narrow-mode mediators, as scripts/check-surface.mjs adds them.
for (const t of ["verstak_bridge", "verstak_oracle", "verstak_collab"])
  surfaceTools.add(t);

// The companion's own skills (assistant, minding) keep the reading
// inline instead of a hop to **entry**: the companion acts on them directly.
const READ_THE_GRAPH =
  'open the node with `verstak_look`, walk the arrow the question needs, and run `verstak_orient(focus=<node>, lens=…)` there for a pattern; answer from what they show — "I don\'t see it", never "there is none"';

const SKILLS = {
  "direct-architect": { source: "references", description: "Fallback procedure for architect when a mediator fails." },
  "direct-design": { source: "references", description: "Fallback procedure for design when a mediator fails." },
  "direct-integrity": { source: "references", description: "Fallback procedure for integrity when a mediator fails." },
  "direct-assembly": { source: "references", description: "Fallback procedure for assembly when a mediator fails." },
  "direct-inquiry": { source: "references", description: "Fallback procedure for inquiry when a mediator fails." },
  "direct-weaving": { source: "references", description: "Fallback procedure for weaving when a mediator fails." },
  "direct-reconcile": { source: "references", description: "Fallback procedure for reconcile when a mediator fails." },
  "direct-foreman": { source: "references", description: "Fallback procedure for foreman when a mediator fails." },
  "direct-autonomous": { source: "references", description: "Fallback procedure for autonomous when a mediator fails." },
  "direct-rules": { source: "references", description: "Fallback procedure for rules when a mediator fails." },
  "direct-feedback": { source: "references", description: "Fallback procedure for feedback when a mediator fails." },
  "direct-reality-audit": { source: "references", description: "Fallback procedure for reality-audit when a mediator fails." },
  "direct-verifier": { source: "references", description: "Fallback procedure for verifier when a mediator fails." },

  assistant: {
    slash: true,
    description:
      "The user's secretary across their cases: a summary of their cases when asked; the user's decisions and answers into cases verbatim, what matters in cases to the user verbatim with provenance; one task for an agent placed as a case and what's in work read from cases; abandoned work checked and its role called. Triggers: 'what's on my plate', 'what's waiting on me', 'how are things', 'what's left', 'any questions for me?', 'what's up with case #N', 'who's doing what', 'what's on fire', 'what's new', 'where are we', 'did you say …?', 'tell them …', 'pass this on', 'what's hanging in my cases', 'tidy up abandoned cases', 'give an agent a task', 'assign to an agent', 'tell an agent to do …', 'what's in work', 'what did I assign', 'assistant'. Does not spread work across agents, raise agents or do the craft. Needs the verstak_* tools.",
    rewrites: [
      [
        "Case laws: the door, `Cross-cutting norms`.",
        "Case laws: join by invitation or share, `read` without joining to look inside, post only when the addressee will have something to read; a delivery doesn't oblige a reply.",
      ],
      ['Vocabulary: the door\'s `Answer` step — "case"', 'Vocabulary: "case"'],
      [" (the door, `Communication`)", ""],
      [" (`references/door-cases.md`, `One-off task`)", ""],
      [" (`references/door-cases.md`, `Ledger`)", ""],
      [
        'none → your post\'s role in the working graph: the role with `attrs` `post=assistant` (`verstak_search(realm=<graph>, q="", node_type="karta", attrs_filter="post:assistant")`), else one named `🗂 Assistant` that carries no other `post`; none → create it unasked — your own seat, not a step in the user\'s work — by `methods/writing.md`: that name, `adhikarin`, `attrs` `{"post":"assistant"}`, no `user` binding and no `group` to a person\'s role — tell the user in a line, then `verstak_stand(realm=<graph>, karta=<that role>)`, never a bare `register` (it opens no seat)',
        "none → say so: the runtime gives the companion its seat; never a bare `register` (it opens no seat)",
      ],
      [
        "that's the graph: `methods/entry.md`.",
        `that's the graph: ${READ_THE_GRAPH}.`,
      ],
    ],
  },
  minding: {
    description:
      "The user's memory in the graph — personal mind addressed as realm mind, without a handle or stored pointer, recalled and written by reflex, not ritual. A NEW TASK: show the user's own way of doing that kind first; a way dictated in steps is recorded as steps. WRITE when a durable fact about the user surfaces and serves no single project: their own machines, expiries, people, opinions, their own way of working (on a development topic too), methods of their own; never harness-local memory. A project's servers, pipeline, dated duties and rules belong to that project's graph. RECALL when the user's own field is in play: 'do you remember', 'what do you know about me', 'what do I have', 'what's on my plate', 'where is it deployed', or a task needs such a fact — then weigh what it changes now: apply, adapt, don't apply, or ask one deciding question. 'remember this' → write; 'set up my memory' → bootstrap. Needs the verstak_* tools.",
  },
  "direct-minding": {
    source: "references",
    description:
      "Fallback for personal memory when a mediator fails.",
    rewrites: [
      [
        "so they come at the start without a search — the bridge gives them with the rules at the session's start, after a compaction and at a subagent's launch; a root session talking with the user, given a block saying personal memory isn't ready, provides it itself (the door, `Start`) — the same block brings",
        'so they are read at the start: one `verstak_search(realm="mind", q="", attrs_filter="slice:agents,ways", limit=100)`, which also brings',
      ],
      [
        "the door's rules of the start, onboarding and this method use the single entry below — a root session that finds it `missing` provides it before reading, then `references/minding-personal-realm.md` — its §1–2 opened and read whole before the first write —",
        "onboarding and this method use the single entry below, then Appendix A1–A2",
      ],
      ["permits creation (reference §1)", "permits creation (A1)"],
      [
        "or name the graph and hand over to `methods/entry.md`.",
        `or name the graph and read it there: ${READ_THE_GRAPH}.`,
      ],
      [
        "Shapes: `references/minding-personal-realm.md` — machines (§7), people (§2b), dated facts (§7), lessons (§8).",
        "Shapes, in the Appendix: machines (A7), people (A2b), dated facts (A7), lessons (A8).",
      ],
      ["not a dossier (reference §2b)", "not a dossier (A2b)"],
      [
        "Fill the skeleton from the reference,",
        "Fill the skeleton from the Appendix (A1–A8, A10),",
      ],
      [' (the door\'s `Survey` table, "no project graph")', ""],
    ],
    // The personal-graph skeleton the home loop needs to bootstrap and write
    // personal mind, inlined from its reference: the loop reads no other file.
    appendix: {
      file: "minding-personal-realm.md",
      heading:
        '## Appendix — the personal mind skeleton\n\nThe set of nodes §3 builds and §2 keeps true, so that one `verstak_orient(realm="mind")` prints a routing answer with no lens: root holons, `attrs.key=true` landmarks, `ACTIVE BIANHUA`. Establish personal memory through the entry above before reading here.',
      sections: ["1", "2", "2b", "3", "4", "5", "6", "7", "7b", "8", "10"],
      rewrites: [
        ["a disposable-class graph (§5)", "a disposable-class graph (A5)"],
        ["it is what keeps §1 cheap", "it is what keeps recall (§1) cheap"],
        ["Dated `sachverhalt` nodes (§7)", "Dated `sachverhalt` nodes (A7)"],
        [
          "may yield nothing (`references/direct-minding.md`, §1b)",
          "may yield nothing (§1b)",
        ],
        [
          "before its form is released (`references/direct-minding.md`, §2)",
          "before its form is released (§2)",
        ],
        [
          "a stored cross-graph agenda (`references/direct-minding.md`, §4)",
          "a stored cross-graph agenda (§4)",
        ],
        ["are modelled (§2b)", "are modelled (A2b)"],
        [
          'Nothing leaves here either (`references/direct-minding.md`, "Privacy").',
          "Nothing leaves here either (Privacy, above).",
        ],
      ],
    },
  },
  onboarding: {
    description:
      "Lead a person with no working graph to working on their own, one step at a time: read the readiness signs from data, offer one step, do it with them, say the result and what it means, read again. Starts from the window's onboarding progress or the bot's button after sign-in, or on the person's word. Triggers: 'onboarding', 'start onboarding', 'help me get started', 'I don't know where to start', 'where do I begin', 'redo onboarding'. Not for a person who already works in their graph — help with their task instead. Needs the verstak_* tools.",
    rewrites: [
      [
        "from the door's Survey, without a separate call",
        "at session start or from the window's or bot's onboarding button, without a separate call",
      ],
      [
        "restore access (`methods/establish-mcp.md`) and read again",
        "say the read failed and read again",
      ],
      ["; from then on the door's seat rule holds.", "."],
    ],
  },
  verstak: {
    source: "door",
    description:
      "Start Verstak, choose a method and work through the oracle and case secretary. Triggers: 'start', 'where do I begin', 'open my graph', 'how do I use Verstak'.",
    rewrites: [
      [
        "→ **product-roadmap**",
        "→ product-roadmap, a plugin-only method this catalogue does not carry",
      ],
      [
        "# Verstak — the door\n",
        `# Verstak — the door\n\n> **In the conversation home.** The runtime gives you your seat: where a skill takes one (\`verstak_stand\`, \`register\`, a satellite), there is nothing to take — speak from the seat you have. Here there is no repository, shell or file access: the bridge's \`prepare\`, code-work, establish-mcp's install and update, onboarding's harness branch and the Survey's repository checks describe what the user's own harness does — say so and offer the step there; never claim to run it.\n`,
      ],
      [
        "A **bold method name** is `methods/<name>.md` — read it, don't recall it.",
        "A **bold method name** is a skill of this catalogue — load it, don't recall it.",
      ],
    ],
  },
  "direct": {
    source: "references",
    description:
      "Fallback when a mediator fails. Restore the affected part of the task.",
    rewrites: [
      [
        "→ **product-roadmap**",
        "→ product-roadmap, a plugin-only method this catalogue does not carry",
      ],
      [
        "and read the file it names in full.",
        "and load the skill it names, in full.",
      ],
      [
        "# Verstak — the door\n",
        `# Verstak — the door\n\n> **In the conversation home.** The runtime gives you your seat: where a skill takes one (\`verstak_stand\`, \`register\`, a satellite), there is nothing to take — speak from the seat you have. Here there is no repository, shell or file access: the bridge's \`prepare\`, code-work, establish-mcp's install and update, onboarding's harness branch and the Survey's repository checks describe what the user's own harness does — say so and offer the step there; never claim to run it.\n`,
      ],
      [
        "A **bold method name** is `methods/<name>.md` — read it, don't recall it.",
        "A **bold method name** is a skill of this catalogue — load it, don't recall it.",
      ],
    ],
  },
  architect: {
    description:
      "Design across teams, settle shared contracts and check the whole. Triggers: 'architect', 'hold integrity', 'design across teams', 'prep a decision', 'architectural review'.",
  },
  assembly: {
    description:
      "Assess whether the parts together achieve the intended result. Triggers: 'assemble the graph', 'reassemble', 'what is really going on here', 'agenda', 'big picture', 'is this transformation reached?'.",
  },
  autonomous: {
    description:
      "The agent's own watch cycle in an attached folder: work only on a signal — the user's word, an agent's message, a vimarsha posed to the role, an event in reality — one piece of work to handover, dependants addressed, the next wake armed. Triggers: 'stand watch', 'you're on duty', 'work on your own', 'take it to merge'; an autonomous session start with an agent role in .verstak.yaml. Needs the verstak_* tools.",
  },
  "code-work": {
    description:
      "Change code in a folder attached to a graph: before the first edit, tests and CI, self-review before a push, the cold review tier, after a merge. Triggers: 'fix this', 'implement', 'build it', 'refactor', 'we've decided, do it', 'review the branch', 'merged', 'shipped', 'tidy after the merge'. Needs the verstak_* tools.",
  },
  collab: {
    slash: true,
    description:
      "Default for every session: cases, choice cards, peer assignments, answer acceptance, and cleanup through the case secretary without background channel noise. Triggers: 'through the case secretary', 'via verstak_collab', 'case via collab', 'card via verstak_collab', verstak_collab, case secretary.",
  },
  collaborate: {
    description:
      "Hold your role's seat, listen and talk in cases: a seat that stops hearing or speaking, authorless writes, a cut frame, leaving a seat; work beyond your mandate, another agent's answer, the user's choice, two agents about to build one thing. Triggers: 'I can't be heard', 'writes have no author', 'ask the other agent', 'this isn't my area', 'escalate to the owner', 'don't both build it'. Needs the verstak_* tools.",
  },
  design: {
    description:
      "Compare alternative designs and test failure paths through the oracle. Triggers: 'design this', 'let us think it through', 'plan the system', 'what are the risks', 'persist this design'.",
  },
  entry: {
    description:
      "Read the graph before any answer about what is recorded: orient on the subject, open the node, walk its arrows, read by the question; answer from the graph, not from memory or code. Triggers: 'orient yourself', 'what does the graph say', 'what's going on', 'why did we decide', 'who owns this', 'we discussed', 'per my notes', 'what is a kriya', explain the method; about to say 'not recorded'; a search returned hits. Needs the verstak_* tools.",
  },
  "establish-mcp": {
    description:
      "Connecting and maintaining the bridge to the graph: no verstak_* tools, or they fail on transport — not connected, an OAuth link, a dead token, silence; a first sign-in; switching instance; DELIVERY BEHIND in a reply; which bridge version is installed. Triggers: 'connect the graph', 'bring up the bridge', 'verstak tools unavailable', 'MCP won't connect', 'OAuth isn't going through', 'update the bridge'.",
  },
  feedback: {
    description:
      "Turn a session's experience of the method and its tools into something fixable: a rule that missed a case, a description that misstated the surface, a fix that worked for an unknown reason, a step with no sign of its own — recorded on the tool's node for its steward, after checking it isn't said already. Triggers: 'feedback', 'give feedback', 'record what didn't work', 'the skill let me down'. Needs the verstak_* tools.",
  },
  foreman: {
    description:
      "Chief of Staff and assignment of cases to a Deputy Chief of Staff, on the user's appointment: the user's word into cases, decisions into the graph, work split across units and accepted back, stalled and empty posts found, escalations filtered and choices put to the user. Triggers: 'take the post', 'split this across the agents', 'run a crew', 'who's stuck', 'who else should we bring up', 'task the agents', 'accept the work', 'plan in waves'. Needs the verstak_* tools.",
  },
  help: {
    description:
      "The person asks how to do something with Verstak, or says it doesn't work: help on the spot — one step in plain words, done with them where the tools allow, and one sentence on how to do it alone next time; a failure acknowledged, named from what the surface shows, worked around. Answers come from readiness, the tools' own descriptions and this delivery's texts, never from memory; no complaint is recorded. Triggers: 'how do I … in Verstak', 'where do I …', 'how to invite / connect / share', 'why doesn\'t it work', 'nothing works'. Needs the verstak_* tools.",
  },
  forgetting: {
    description:
      "Take a word of rejection and let go by kind: the word's force read, its subject outlined, each part's ground told apart (will, thesis, time, form, schema, harm), the meaning kept and dependants rebound before anything is released, then each part released, refuted and kept, rewritten or replaced; someone else's record without firm knowledge goes to a forgetting case with the holders. Triggers: 'this whole direction is nonsense', 'forget it', 'drop this', 'we're not doing that', 'this looks outdated'. Needs the verstak_* tools.",
  },
  inquiry: {
    description:
      "Explore open questions, test answers and distinguish settlement from withdrawal. Triggers: 'what is open', 'close this question', 'keep this question', 'park this question', 'triage the questions'.",
  },
  intake: {
    description:
      "Bring outside testimony into the project with its source and limits. Triggers: 'ingest this', 'seed the graph from these issues', 'add this issue', 'record this post', 'distribute this review across the cases'.",
    rewrites: [
      [
        "`product-roadmap` composes this method",
        "the plugin's product-roadmap method, not in this catalogue, composes this method",
      ],
    ],
  },
  "direct-intake": {
    source: "references",
    description:
      "Fallback for intake when a mediator fails.",
    rewrites: [
      [
        "`product-roadmap` composes this method",
        "the plugin's product-roadmap method, not in this catalogue, composes this method",
      ],
    ],
  },
  integrity: {
    description:
      "Trace affected neighbours in both directions before changing a contract. Triggers: 'integrate X with Y', 'integration scope', 'cold review', 'who is affected', 'what breaks', 'is this backed by the graph', 'claim audit'.",
  },
  lead: {
    description:
      "Lead a case: set work in it, accept work claimed done, part two agents on one thing, agree a joint between two sides, split a case that gathers several subjects, hand the lead over, close the case when its subject is answered. Triggers: 'lead the case', 'you lead', 'close the case', 'hand over the lead'; you opened a case by a write or by talk. Leading gives no role's rights. Needs the verstak_* tools.",
  },
  "reality-audit": {
    description:
      "Witnessing by reality before saying verified, done, green or works: freeze the claims, name each one's canonical carrier and falsifier, climb the ladder to the first failure, one verdict per claim; scratch evidence stays provisional. Triggers: 'reality audit', 'does it really work', 'check the canonical artifact', 'tests passed'; after an owner correction or a failed falsifier; a non-zero exit code or mixed output. Needs the verstak_* tools.",
  },
  rules: {
    description:
      "Record a rule for agents so that it reaches them at its moment of work: the bridge gives what is marked for agents at the session's start or before the first call of a stage. Triggers: a correction of how agents work, 'here it must be so', 'always do so', 'never do that', 'remember a rule of the project', 'a rule for agents', add a rule for agents; a trap of the repository or a new way of checking is found. Consult the oracle. Needs the verstak_* tools.",
  },
  verifier: {
    description:
      "Check work someone else made by the ways of checking the graph holds: find them in the project and its enclosing areas, choose those of the claim's class, run them on their carrier, one verdict per claim. Triggers: 'check what was made', 'accept the work by the project's ways', 'what verifies this', 'run the check', verify the change; at the start of the verifier subagent. Composes reality-audit. Needs the verstak_* tools.",
  },
  oracle: {
    slash: true,
    description:
      "Default for every session: graph knowledge, personal memory, and reality-verification rules via three-part intention / text / provenance inquiries, reality safety net, and escalation to oracle-architect. Triggers: 'through the oracle', 'via verstak_oracle', 'orient via verstak_oracle', 'record via the oracle', 'reality rule via the oracle', verstak_oracle, graph oracle.",
  },
  reconcile: {
    description:
      "Two-way reconciliation of code and graph at the end of a material task: what the work made true the graph says, what stopped being true it no longer does, comments that retell the graph go. Triggers: 'reconcile', 'check the code against the graph', 'tidy the graph', 'weave your area', 'pay the graph's debts', 'does the graph match the code', 'the graph lies about the code'. Needs the verstak_* tools.",
  },
  weaving: {
    description:
      "Trace a missing handoff and repair the record through the oracle. Triggers: 'weave', 'stitch', 'close the lifecycle', 'fix the tensions', 'links are missing', 'where does this come from'.",
  },
  work: {
    slash: true,
    description:
      "Default for every session: the main agent's full task and watch loop — start, post-compaction recovery, isolated worktree, red-before-code, subagents, terminal reality ladder, five-step post-merge closure, and watch tacts through the oracle and case secretary. Triggers: 'work loop via the oracle', 'watch via verstak_oracle', 'code through the oracle', work loop, mediated watch.",
  },
  writing: {
    description:
      "Write a node into the graph — phenomenon, kriya, vimarsha, holon, role, transformation: search first, then the type, given_as, modes and arrows. Use always before verstak_add_*, a verstak_batch that creates nodes, or a verstak_update that rewrites a body, and when the node type or modes are unclear. Triggers: 'record this', 'write this down', 'add a node', 'create a kriya', 'put it in the graph'. Needs the verstak_* tools.",
  },
  "collaborate-delegation": {
    source: "references",
    description:
      "Reference for the collaborate, foreman, architect and code-work skills: the home set of subagent role files the bridge lays without a model pin, the ten roles and their returns, the satellite entry and the launch rules. Load when one of those skills points here; not a task of its own.",
  },
  "door-repo-setup": {
    source: "references",
    description:
      "Reference for the verstak skill: an AGENTS.md and a project gate set up only on the person's direct word — sources in order, no one else's style norms, a compact skeleton, the check before handing over. Load when the door points here; not a task of its own.",
  },
  "establish-mcp-harness-surfaces": {
    source: "references",
    description:
      "Reference for establish-mcp, autonomous and the delegation roles: where each harness reads instructions and fires automation — Claude Code, Codex, OpenCode, pi — the ritual plugin sample, and what to do when a subagent's entry or the bridge does not come up. Load when one of those points here; not a task of its own.",
  },
  "establish-mcp-hooks": {
    source: "references",
    description:
      "Reference for establish-mcp: the exact Claude Code hook shapes of the delivery — start, push, merge, memory guard, the blocking question tool — with their samples, for an older delivery and for reading a repository's own hook. Load when a skill points here; not a task of its own.",
  },
  "establish-mcp-orca": {
    source: "references",
    description:
      "Reference for the establish-mcp skill: teaching your own Orca to raise an agent by invitation — the mapping the owner sets, reading the bridge's demands, the dry plan, the spawned_for pair, one permitted launch and its stop. Load when establish-mcp points here; not a task of its own.",
  },
  "minding-launcher": {
    source: "references",
    description:
      "Reference for the minding skill: the user's launcher description in personal mind — its card, slice and JSON body, the questions that fill it, what of it may leave mind. Load when minding points here; not a task of its own.",
  },
  "minding-intake-target": {
    source: "references",
    description:
      "Reference for the minding skill: the user's intake target in personal mind — where forwarded text may be let in, its card, slice and filter keys, the search that finds targets, what of it may leave mind. Load when minding points here; not a task of its own.",
  },
  "collaborate-channel": {
    source: "references",
    description:
      "Reference for the collaborate skill: the channel's mechanics — seats, sockets, frames, watchdogs, per-harness listening, reaching an unbound owner, the failure table. Load when the channel broke or a skill points here; not a task of its own.",
  },
  "door-start": {
    source: "references",
    description:
      "Reference for the verstak skill: the mechanics of Start — addresses and the personal slice, the primer, the seat for a watch or a write, the folder's binding, the greeting and hearing. Load when the door's Start points here; not a task of its own.",
  },
  "door-cases": {
    source: "references",
    description:
      "Reference for the verstak skill: cases and cards — case laws, a one-off task and the take card, waiting on an answer, the ledger of lines. Load when the door's Agent moments or a method points here; not a task of its own.",
  },
  "door-menu": {
    source: "references",
    description:
      "Reference for the verstak skill: the empty invocation — the readiness ladder first, then orientation, then one question from what was seen. Load when the door points here; not a task of its own.",
  },
  "door-phrasebook": {
    source: "references",
    description:
      "Reference for the verstak skill: what users call the thing they need — the marker phrases that tell neighbouring methods apart when a request falls between routes or into none. Load when the door points here; not a task of its own.",
  },
  "writing-batch": {
    source: "references",
    description:
      "Reference for the writing skill: batch writes with verstak_batch — order, inline arrows, temp references. Load when writing points here; not a task of its own.",
  },
  "writing-given-as": {
    source: "references",
    description:
      "Reference for the writing skill: given_as — the decision tree, the nests and the arrow matrix. Load when writing points here; not a task of its own.",
  },
  "writing-modes": {
    source: "references",
    description:
      "Reference for the writing and reconcile skills: the three mode axes — self-check, patterns, cell words, moves. Load when a skill points here; not a task of its own.",
  },
};

const SOURCE_DIR = {
  door: join(root, "skills", "verstak"),
  methods: methodsDir,
  references: referencesDir,
  templates: join(root, "skills", "verstak", "templates"),
};

function sourceFile(name, spec) {
  const source = spec.source ?? "methods";
  return source === "door" ? "SKILL.md" : `${name}.md`;
}

// Pointers the home loop cannot follow; none may survive the rewrites.
const DANGLING = [
  /methods\//,
  /references\//,
  /templates\//,
  /\bthe door\b/i,
  /\]\(/,
  /\*\*product-roadmap\*\*/,
  /\breference §/,
];

function rewriteOnce(body, rewrites, where) {
  for (const [from, to] of rewrites) {
    const count = body.split(from).length - 1;
    if (count !== 1) {
      errors.push(
        `${where}: rewrite expected once, found ${count}: ${JSON.stringify(from)}`,
      );
      continue;
    }
    body = body.replace(from, () => to);
  }
  return body;
}

// The named `## N · Title` sections of a reference, demoted to `### AN · Title`.
function appendix(spec) {
  const where = `references/${spec.file}`;
  const text = readFileSync(join(referencesDir, spec.file), "utf8");
  const parts = text.split(/^(?=## )/m);
  const picked = spec.sections.map((n) => {
    const part = parts.find((p) => p.startsWith(`## ${n} · `));
    if (!part) errors.push(`${where}: section §${n} not found`);
    return part ? part.replace(/^## (\S+) · /, "### A$1 · ").trimEnd() : "";
  });
  return (
    rewriteOnce([spec.heading, ...picked].join("\n\n"), spec.rewrites, where) +
    "\n"
  );
}

const errors = [];

// Every name a pointer can resolve to: the stems of the door's files.
const STEMS = new Set(
  ["methods", "references", "templates"].flatMap((s) =>
    readdirSync(SOURCE_DIR[s])
      .filter((f) => f.endsWith(".md"))
      .map((f) => f.slice(0, -3)),
  ),
);

// Applies fn to the text outside fenced blocks: a fence is a verbatim artifact
// (a hook, a role body the bridge installs) and keeps its bytes.
function outsideFences(text, fn) {
  const parts = text.split(/^(?=[ \t]*(?:```|~~~))/m);
  let fenced = false;
  return parts
    .map((part) => {
      const opens = /^[ \t]*(?:```|~~~)/.test(part);
      if (!opens) return fenced ? part : fn(part);
      const [fenceLine, ...rest] = part.split("\n");
      const wasFenced = fenced;
      fenced = !fenced;
      if (wasFenced) return fenceLine + "\n" + fn(rest.join("\n")); // a closing fence; the rest is outside
      return part; // an opening fence and the fenced text up to the next fence line
    })
    .join("");
}

function render(name, spec) {
  const source = spec.source ?? "methods";
  const where = `${source === "door" ? "" : `${source}/`}${sourceFile(name, spec)}`;
  let text = readFileSync(
    join(SOURCE_DIR[source], sourceFile(name, spec)),
    "utf8",
  );
  // The door's own frontmatter is the plugin's; the home gets its own below.
  if (source === "door") text = text.replace(/^---\n[\s\S]*?\n---\n+/, "");
  const front = ["---", `name: ${name}`];
  if (spec.slash) front.push("slash: true");
  front.push(`description: ${JSON.stringify(spec.description)}`, "---", "");
  // A template is the text of a file align writes into a repository, pointers
  // and all: it ships verbatim inside a fence, nothing rewritten.
  if (source === "templates")
    return front.join("\n") + "\n" + `~~~~markdown\n${text.trimEnd()}\n~~~~\n`;
  let body = rewriteOnce(text, spec.rewrites ?? [], where);
  if (spec.appendix) body = body.trimEnd() + "\n\n" + appendix(spec.appendix);
  // A file named by path becomes the name load_skill opens: a method its bold
  // name, as the door writes it (in code inside bold text, which bold can't
  // nest); a reference or a template its name in code. The door is `verstak`.
  body = outsideFences(body, (part) => {
    part = part.replace(/`methods\/([a-z-]+)\.md`/g, (m, x, at) => {
      const before = part.slice(part.lastIndexOf("\n", at) + 1, at);
      return (before.split("**").length - 1) % 2 ? `\`${x}\`` : `**${x}**`;
    });
    part = part.replace(/`(?:references|templates)\/([a-z-]+)\.md`/g, "`$1`");
    return source === "door"
      ? part
      : part.replace(/\b[Tt]he door\b/g, "`verstak`");
  });
  let fenced = false;
  body.split("\n").forEach((line, i) => {
    // A fenced block is a verbatim artifact (a hook, a file); its text is not a pointer.
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    for (const re of DANGLING) {
      if (source === "door" && re.source === "\\bthe door\\b") continue;
      if (re.test(line))
        errors.push(
          `home/${name}/SKILL.md body:${i + 1}: pointer the home cannot follow (${re}): ${line.trim().slice(0, 120)}`,
        );
    }
    for (const [, named] of line.matchAll(
      /(?:\*\*|`)([a-z][a-z-]*)(?:\*\*|`)/g,
    )) {
      if (STEMS.has(named) && !(named in SKILLS))
        errors.push(
          `home/${name}/SKILL.md body:${i + 1}: ${named} is not in the home catalogue`,
        );
    }
    for (const [tool] of line.matchAll(/\bverstak_[a-z_]+/g)) {
      if (!tool.endsWith("_") && !surfaceTools.has(tool))
        errors.push(
          `home/${name}/SKILL.md body:${i + 1}: ${tool} is not on the surface (fixtures/surface.json)`,
        );
    }
  });
  return front.join("\n") + "\n" + body;
}

const check = process.argv.includes("--check");
const outputs = Object.entries(SKILLS).map(([name, spec]) => [
  name,
  render(name, spec),
]);

if (errors.length === 0) {
  if (check) {
    const present = existsSync(homeDir) ? readdirSync(homeDir) : [];
    for (const extra of present.filter((n) => !(n in SKILLS))) {
      errors.push(
        `home/${extra}: not generated from the skill — remove it or add it to scripts/build-home.mjs`,
      );
    }
    for (const [name, text] of outputs) {
      const path = join(homeDir, name, "SKILL.md");
      if (!existsSync(path))
        errors.push(`home/${name}/SKILL.md: missing (run 'make build')`);
      else if (readFileSync(path, "utf8") !== text)
        errors.push(
          `home/${name}/SKILL.md: differs from its source under skills/verstak/ (run 'make build' and commit)`,
        );
    }
  } else {
    for (const [name, text] of outputs) {
      mkdirSync(join(homeDir, name), { recursive: true });
      writeFileSync(join(homeDir, name, "SKILL.md"), text);
    }
  }
}

if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  process.exit(1);
}
console.log(
  check
    ? "✓ home/ in sync with skills/verstak/methods/"
    : `Built: ${outputs.map(([n]) => `home/${n}/SKILL.md`).join(" ")}`,
);
