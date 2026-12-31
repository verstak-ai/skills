// The delivery layer: the core (js/) takes everything that tells this delivery
// apart through this one path. Order is by file path: the machine's config, the context gate, the contract support,
// language, server prose forms (patterns/), product name, protocol, question scope, launch basis, version, words
// (words/).
export { DEFAULT_SERVER_URL } from "./config.ts";
export { CONTEXT_DOOR, CONTEXT_GATE, type ContextGateWords } from "./context-gate.ts";
export { AGENTS_BUDGET, CONTRACT_SUPPORT } from "./contract.ts";
export { DEFAULT_LANG, type Lang, langOfServer, LANGS } from "./lang.ts";
export { ORACLE_PROMPTS, type OraclePromptWords } from "./mediator-prompts.ts";
export {
  ORACLE_PATTERNS,
  resolveShowRefs,
  sanitizeMediatorProse,
  stripSurfaceRefs,
} from "./oracle-surface.ts";
export { BOARD_FORM, BOARD_HEADER } from "./patterns/board.ts";
export { CASE_EXIT_CLOSED } from "./patterns/caseexit.ts";
export {
  ACTION_LIST_RE,
  SEAT_GONE_RE,
  SECRETARY_DOWN_RE,
  UNATTRIBUTED_RE,
} from "./patterns/channel.ts";
export { SERVER_CHOICE } from "./patterns/config.ts";
export { COVER } from "./patterns/cover.ts";
export { NOTICE_MARK } from "./patterns/deliver.ts";
export { LAUNCH_LINE, LAUNCH_WORD } from "./patterns/launch.ts";
export { MIND_MISSING, MIND_PRESENT, MIND_ROW } from "./patterns/mind.ts";
export { MINE_NONE, MINE_ROW } from "./patterns/mine.ts";
export { REALITY_DELTA_HEADER_RE, REALITY_NOT_FOUND_RE } from "./patterns/reality.ts";
export { REPO_SIGNS } from "./patterns/reposigns.ts";
export { SAT_LOGIN_RE, SAT_OLD_FLAG_RE } from "./patterns/satprobe.ts";
export { LAYOUT_LABEL, SECTIONS } from "./patterns/sections.ts";
export {
  APP_DIR,
  BB_PLUGINS,
  BRIDGE_FILE,
  BRIDGE_NAME,
  BRIDGE_SKILL,
  CLIENTS,
  COMMAND,
  CONNECTOR_PATTERN,
  DSH_PLUGIN,
  DSH_PROFILE,
  ENV_PREFIX,
  envName,
  GLOBAL_PREFIX,
  HOME_BRIDGE_FILE,
  HOME_DIR,
  HOOKS_SECTION,
  INSTALL_LEDGER_FILE,
  OPENCLAW_SESSION_KEY,
  PI_EXTENSION_FILE,
  PLUGIN_COPY_FILE,
  PLUGIN_FILE,
  PLUGIN_NAME,
  PRODUCT,
  RUN_MARK_KEY,
  RUNTIME_PREFIX,
  SATELLITE_CODE,
  SERVER_URLS,
  SHARED_SERVER_ENV,
  SKILL_LEDGER_FILE,
  SKILL_MANIFEST_FILE,
  SKILL_SET,
  SKILL_STAMP_MASK,
  SUB_ENTRY_PREFIX,
} from "./product.ts";
export {
  COLLAB_KEY,
  DONE_KEY,
  FRAME_MARK,
  HALTS_CAPABILITY,
  HINTS_KEY,
  HINTS_WAKE_KEY,
  ID_PREFIX,
  LAYOUT_HEAD,
  LOGGERS,
  method,
  MODEL_HEALTH_HEADER,
  ORACLE_PLAN_CAPABILITY,
  ORCHESTRA_HEADER,
  SERVER_LOCALE,
  serverProtocol,
  SPAWN_LINE,
  STANDING_CAPABILITY,
  STRUCTURED_CAPABILITY,
  tool,
  TOOL_PREFIX,
} from "./protocol.ts";
export { QUESTION_SCOPE } from "./questions.ts";
export { ROLES, type RoleSpec } from "./roles.ts";
export { SPAWNED_FOR_ENV, spawnedForSchema } from "./spawned-for.ts";
export {
  AGENTS_SLICE,
  FORMER_AGENTS_SLICES,
  FORMER_VERIFY_SLICE,
  type Stage,
  STAGES,
  START_KRIYA,
} from "./stages.ts";
export { BUILD_MARK, CHANNEL_MARK, VERSION } from "./version.ts";
export { ABSORB, type AbsorbWords } from "./words/absorb.ts";
export { AGENT_RECORDS, type AgentRecordsWords } from "./words/agentrecords.ts";
export { APPSERVER, type AppServerWords } from "./words/appserver.ts";
export { ASK, type AskWords } from "./words/asks.ts";
export { BACKLOG, type BacklogWords } from "./words/backlog.ts";
export { BRIDGE_CLIENT, type BridgeClientWords } from "./words/bridge-client.ts";
export { CALL, type CallWords } from "./words/call.ts";
export { CHANNEL, type ChannelWords } from "./words/channel.ts";
export { CHILDREN, type ChildrenWords, type PulseUnit } from "./words/children.ts";
export { CLI, type CliWords } from "./words/cli.ts";
export {
  AGY_COMPACT_BARE,
  type AgyCompactBareWords,
  COMPACTION,
  type CompactionWords,
} from "./words/compaction.ts";
export { CONTRACT_WORDS, type ContractWords } from "./words/contract.ts";
export { COVER_MIGRATE, type CoverMigrateWords } from "./words/covermigrate.ts";
export { DEAF, type DeafWords } from "./words/deaf.ts";
export { DIRECT_READ_WORD, type DirectReadWords } from "./words/direct-reads.ts";
export { DOCTOR, type DoctorWords } from "./words/doctor.ts";
export { AGY, type AgyWords } from "./words/doctoragy.ts";
export { DOCTOR_CLIENTS, type DoctorClientsWords } from "./words/doctorclients.ts";
export { HARNESS, type HarnessWords } from "./words/doctorharness.ts";
export { DOOR, type DoorWords } from "./words/door.ts";
export { DSH, type DshWords } from "./words/dsh.ts";
export { FRAME_CAPTION, type FrameCaptionWords } from "./words/frame-caption.ts";
export { FRAME_COLLAB, type FrameCollabWords } from "./words/frame-collab.ts";
export { FRAME_LAYOUT, type FrameLayoutWords, type VimarshaFacts } from "./words/frame-layout.ts";
export {
  CASE_LINE,
  type CaseLineWords,
  FRAME_TEXT,
  type FrameTextWords,
  type PersonDelivery,
} from "./words/frame-text.ts";
export { HANDOFF, type HandoffWords } from "./words/handoff.ts";
export { HEARING, type HearingWords } from "./words/hearing.ts";
export { HINTS, type HintWords } from "./words/hints.ts";
export { HOLD, type HoldWords } from "./words/hold.ts";
export { INSTALL, type InstallWords, type RefusalCode, type StepCode } from "./words/install.ts";
export { LAUNCH, type LaunchWords } from "./words/launch.ts";
export { LEAD, type LeadWords } from "./words/leads.ts";
export { LEAVE, type LeaveWords } from "./words/leave.ts";
export { LINE_LIMIT, type LineCut, type LineLimitWords } from "./words/linelimit.ts";
export { LISTEN, type ListenWords } from "./words/listen.ts";
export { LOGIN, type LoginWords } from "./words/login.ts";
export { LOST, type LostWords } from "./words/lostplaces.ts";
export { MACHINE_STATUS, type MachineStatusWords } from "./words/machinestatus.ts";
export { MCP_ENTRY } from "./words/mcpentry.ts";
export { type DelegatedTier, MIND_FENCE, type MindFenceWords } from "./words/mindfence.ts";
export { MOMENT, type MomentWords } from "./words/moment.ts";
export { NAMES, type NameWords } from "./words/names.ts";
export { NARROW, type NarrowWords } from "./words/narrow.ts";
export {
  CALLBACK,
  type CallbackWords,
  DEVICE_CLIENT,
  type DeviceClientWords,
} from "./words/oauth.ts";
export { ONBOARD_START, type OnboardStartWords } from "./words/onboardstart.ts";
export { OPENCODE, type OpencodeWords } from "./words/opencode.ts";
export { OPENCODE_KEEP, type OpencodeKeepWords } from "./words/opencode-keep.ts";
export {
  ORACLE_WORDS,
  type OraclePendulum,
  type OracleStartAddr,
  type OracleToolWords,
} from "./words/oracle.ts";
export { type NarrowBriefMode, ORCHESTRA, type OrchestraWords } from "./words/orchestra.ts";
export { ORCHESTRA_AUTO, type OrchestraAutoWords } from "./words/orchestra-auto.ts";
export { OWNER, type OwnerWords } from "./words/owner.ts";
export { PERSON, type PersonWords } from "./words/person.ts";
export { PI, type PiWords } from "./words/pi.ts";
export { PLACES, type PlacesWords } from "./words/places.ts";
export { PLUGIN, type PluginWords } from "./words/plugin.ts";
export { PREPARE, type PrepareAddr, type PrepareLeft, type PrepareWords } from "./words/prepare.ts";
export { QUESTION_GUARD, type QuestionGuardWords } from "./words/question-guard.ts";
export { QUESTIONS, type QuestionWords } from "./words/questions.ts";
export { REALITY_GUARD, type RealityGuardWords } from "./words/realityguard.ts";
export { REALITY_MIGRATE, type RealityMigrateWords } from "./words/realitymigrate.ts";
export { REALMS, type RealmsWords } from "./words/realms.ts";
export { RELEASES, type ReleasesWords } from "./words/releases.ts";
export { RESUME, type ResumeWords } from "./words/resume.ts";
export { RETURN_GATE, type ReturnGateWords } from "./words/returngate.ts";
export { RITES, type RiteWords } from "./words/rites.ts";
export { RITUALS, type RitualWords } from "./words/rituals.ts";
export { RITUAL_START, type RitualStartWords } from "./words/ritualstart.ts";
export {
  ROOM,
  ROOM_AUTO,
  ROOM_REL,
  type RoomAutoWords,
  type RoomRelWords,
  type RoomWords,
  VERDICT,
  type VerdictWords,
} from "./words/rooms.ts";
export { ROOT_SEAT, type RootSeatWords } from "./words/rootseat.ts";
export { RUN_END, type RunEndWords } from "./words/runend.ts";
export { SATELLITE, type SatelliteWords } from "./words/satellite.ts";
export { SAT_PROBE, type SatProbeWords } from "./words/satprobe.ts";
export { SECRETARY_WORDS, type SecretaryToolWords } from "./words/secretary.ts";
export { type Kin, SEPARATE, type SeparateWords } from "./words/separate.ts";
export { SESSION_CHANGE } from "./words/sessionchange.ts";
export { SIGN_IN_TOOL, type SignInToolWords } from "./words/signin.ts";
export { SKILL_CATCHUP, type SkillCatchupWords } from "./words/skillcatchup.ts";
export { SKILLS, type SkillsWords } from "./words/skills.ts";
export { SPAWNED_FOR, type SpawnedForWords } from "./words/spawned-for.ts";
export { STALE, type StaleWords } from "./words/stalebatch.ts";
export { STAND, type StandWords } from "./words/stand.ts";
export { STANDING, type StandingWords } from "./words/standing.ts";
export { STANDINGS, type StandingsWords } from "./words/standings.ts";
export { STAND_MISS, type StandMissWords } from "./words/standmiss.ts";
export { STAND_MOVES, type StandMovesWords } from "./words/standmoves.ts";
export { STAND_TOOL, type StandToolWords } from "./words/standtool.ts";
export { STATUS, type StatusWords } from "./words/status.ts";
export { STATUS_POST, type StatusPostWords } from "./words/statuspost.ts";
export { STOP, type StopWho, type StopWords } from "./words/stop.ts";
export { STOP_CLI, type StopCliWords } from "./words/stopcli.ts";
export { SUBAGENT, type SubagentWords } from "./words/subagents.ts";
export { SUSPEND, type SuspendWords } from "./words/suspend.ts";
export { THIN, type ThinWords } from "./words/thin.ts";
export { TURN, type TurnWords } from "./words/turn.ts";
export { UNNAMED, type UnnamedWords } from "./words/unnamed.ts";
export { UPDATE, type UpdateWords } from "./words/update.ts";
export { USAGE, type UsageWords } from "./words/usage.ts";
export { WATCHDOG, type WatchdogWords } from "./words/watchdog.ts";
