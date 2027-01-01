# Changelog

## [4.25.3](https://github.com/verstak-ai/skills/compare/v4.25.2...v4.25.3) (2027-01-01)


### Bug Fixes

* **skills:** return the doer to the graph after a review and a refused record ([#556](https://github.com/verstak-ai/skills/issues/556)) ([72df4b0](https://github.com/verstak-ai/skills/commit/72df4b035298edc7401735ffa19bde92831ef813))

## [4.25.2](https://github.com/verstak-ai/skills/compare/v4.25.1...v4.25.2) (2027-01-01)


### Bug Fixes

* **bridge:** sync core v8.53.2; a launched seat's end is read from that seat ([#554](https://github.com/verstak-ai/skills/issues/554)) ([add8e46](https://github.com/verstak-ai/skills/commit/add8e461f080f782efc2d609f4953582424b1c02))

## [4.25.1](https://github.com/verstak-ai/skills/compare/v4.25.0...v4.25.1) (2027-01-01)


### Bug Fixes

* **bridge:** sync core v8.53.1; one home for the review brief, seam pairs go to the case ([#552](https://github.com/verstak-ai/skills/issues/552)) ([ccf6cc4](https://github.com/verstak-ai/skills/commit/ccf6cc48e196a045b628fedd22c3143113a501ee))

## [4.25.0](https://github.com/verstak-ai/skills/compare/v4.24.0...v4.25.0) (2027-01-01)


### Features

* **bridge:** sync core v8.53.0; design keeps live practice, the seam comes before the edit ([#549](https://github.com/verstak-ai/skills/issues/549)) ([e58a7cd](https://github.com/verstak-ai/skills/commit/e58a7cdae2826f3d5eb01522332612660143b27a))


### Bug Fixes

* **skills:** tell seen practice from recorded, keep permission refusals, brief reviewers without outcomes ([#551](https://github.com/verstak-ai/skills/issues/551)) ([b7bc84b](https://github.com/verstak-ai/skills/commit/b7bc84b742270b9b73d0c06ecccf2323b0a9756a))

## [4.24.0](https://github.com/verstak-ai/skills/compare/v4.23.0...v4.24.0) (2026-12-31)


### Features

* **bridge:** sync core v8.52.0 with the harness-independent oracle planner ([#546](https://github.com/verstak-ai/skills/issues/546)) ([20ecd74](https://github.com/verstak-ai/skills/commit/20ecd74ae58cd0bfc68c44b9762d2a58369fe1e1))

## [4.23.0](https://github.com/verstak-ai/skills/compare/v4.22.1...v4.23.0) (2026-12-31)


### Features

* **bench:** EvoCode-Bench v2 runner, dry qualification without paid calls ([40f0045](https://github.com/verstak-ai/skills/commit/40f0045e8c8ba062e94e67d6b216b6b1798fe134))
* **bridge:** sync core v8.51.0 with the local oracle planner ([7530684](https://github.com/verstak-ai/skills/commit/753068486cca39bd7ba37d3a15a7c74ddf668ed3))

## [4.22.1](https://github.com/verstak-ai/skills/compare/v4.22.0...v4.22.1) (2026-12-30)


### Bug Fixes

* identify Secretary notifications and route replies to the original message ([#541](https://github.com/verstak-ai/skills/issues/541)) ([56422a5](https://github.com/verstak-ai/skills/commit/56422a51a4c6c61051aff7d71c759830e474b070))

## [4.22.0](https://github.com/verstak-ai/skills/compare/v4.21.1...v4.22.0) (2026-12-30)


### Features

* address graphs, cases and launches by public numbers instead of internal ids ([#539](https://github.com/verstak-ai/skills/issues/539)) ([64bf7c8](https://github.com/verstak-ai/skills/commit/64bf7c80b7c24c9ae9bebdfcd2de7c77e790e4bc))

## [4.21.1](https://github.com/verstak-ai/skills/compare/v4.21.0...v4.21.1) (2026-12-27)


### Bug Fixes

* let delegated agents join confirmed projects without an owner handle ([#537](https://github.com/verstak-ai/skills/issues/537)) ([bfe468d](https://github.com/verstak-ai/skills/commit/bfe468da74d51d7799f3d9e89ad76505ffc8c0d2))

## [4.21.0](https://github.com/verstak-ai/skills/compare/v4.20.1...v4.21.0) (2026-12-26)


### Features

* sync bridge core to cae37528 and attach folders through settings, prepare and mediators ([#533](https://github.com/verstak-ai/skills/issues/533)) ([6b13c3c](https://github.com/verstak-ai/skills/commit/6b13c3c77c82983bf34d6601764b8800a8957a33))
* sync bridge core to e05d3a72 and teach delegated mind via oracle ([#532](https://github.com/verstak-ai/skills/issues/532)) ([4154c04](https://github.com/verstak-ai/skills/commit/4154c04e97de232306b99393ad13efa01faaa280))
* use the oracle and case secretary by default with a shared fallback ([#530](https://github.com/verstak-ai/skills/issues/530)) ([d3a7ebd](https://github.com/verstak-ai/skills/commit/d3a7ebdf64b5546732fb1e0220827a0882571c2d))


### Bug Fixes

* align fallback, verification and handover rules across agent roles ([#536](https://github.com/verstak-ai/skills/issues/536)) ([bc17801](https://github.com/verstak-ai/skills/commit/bc17801820e3375b1dfc8d575e8d44eac6c3839a))
* bind a role made in advance by the person's name in onboarding, as the owner decided ([#534](https://github.com/verstak-ai/skills/issues/534)) ([88a6784](https://github.com/verstak-ai/skills/commit/88a67843ef38c609b96927f6a92c21f807a3cd12))
* preserve owner decisions and verification steps when agents use mediators by default ([#535](https://github.com/verstak-ai/skills/issues/535)) ([4370d9b](https://github.com/verstak-ai/skills/commit/4370d9b92b006acc642e42b0ad82c81c8bb7e215))

## [4.20.1](https://github.com/verstak-ai/skills/compare/v4.20.0...v4.20.1) (2026-12-25)


### Bug Fixes

* launch roles strictly through protocol invitations and use verstak CLI from PATH ([#528](https://github.com/verstak-ai/skills/issues/528)) ([4e62b13](https://github.com/verstak-ai/skills/commit/4e62b13001d83719cfcdc1c5c8bd7a3c9d1e7a77))

## [4.20.0](https://github.com/verstak-ai/skills/compare/v4.19.0...v4.20.0) (2026-12-25)


### Features

* a lead sees its stalled child agents, raised agents run without confirmations by one step of the person, and an agent's seat belongs to its conversation ([#527](https://github.com/verstak-ai/skills/issues/527)) ([287cd2f](https://github.com/verstak-ai/skills/commit/287cd2f7f276a867a91bd57c6483958dc456c805))
* doctor sums up every client of the machine, and a frame in a BB thread shows as one caption line ([#525](https://github.com/verstak-ai/skills/issues/525)) ([ae320ef](https://github.com/verstak-ai/skills/commit/ae320effef4f1c26ee821a4d03f509d9367b8616))


### Bug Fixes

* SETUP.md sets up every harness of the machine, not one ([#523](https://github.com/verstak-ai/skills/issues/523)) ([2310a76](https://github.com/verstak-ai/skills/commit/2310a76dc9c8f379e4f69c60346a690293f16b1e))
* the case secretary's shield is said as conditional, and unscreened frames have a rule ([#526](https://github.com/verstak-ai/skills/issues/526)) ([0f78c22](https://github.com/verstak-ai/skills/commit/0f78c222d3089bfafde0c5dd9fa4125e203cb03c))

## [4.19.0](https://github.com/verstak-ai/skills/compare/v4.18.0...v4.19.0) (2026-12-24)


### Features

* the bridge core at iskron-ai/skills v8.42.0 and the verstak delivery under its mechanisms ([#517](https://github.com/verstak-ai/skills/issues/517)) ([6c505cd](https://github.com/verstak-ai/skills/commit/6c505cd9775ed285d094125911b73120f539c19c))
* the rules and verifier methods, the installation without npx in the corpus, the corpus in plain English ([#519](https://github.com/verstak-ai/skills/issues/519)) ([544d4eb](https://github.com/verstak-ai/skills/commit/544d4eb3c90bc309531d5827a9b49d07c686fde7))


### Bug Fixes

* the corpus and the words by the full reading of the 4.19.0 candidate, and the release PR's suites judge the committed outputs ([#521](https://github.com/verstak-ai/skills/issues/521)) ([af01e5e](https://github.com/verstak-ai/skills/commit/af01e5ed6d340f1a228b30961e4eb868378c6e6f))
* the platform's wake-ups of one batch stand in one section under one head, and the watch method carries the step by a tact's frame ([#520](https://github.com/verstak-ai/skills/issues/520)) ([d8a68cf](https://github.com/verstak-ai/skills/commit/d8a68cfb454bac641f78aa478232ab610ba81c1b))
* uninstall --purge says it takes the bridge's whole directory, a file of one's own put there included ([#522](https://github.com/verstak-ai/skills/issues/522)) ([a93f55b](https://github.com/verstak-ai/skills/commit/a93f55b18b85665622ffd8d71203ceaf554438bc))

## [4.18.0](https://github.com/verstak-ai/skills/compare/v4.17.3...v4.18.0) (2026-12-23)


### Features

* threads the bridge raises in BB stand under their caller's, titled by role and case; the BB plugin wakes a thread once, with one laid-out message ([#513](https://github.com/verstak-ai/skills/issues/513)) ([a277f9d](https://github.com/verstak-ai/skills/commit/a277f9df862dcfca27dc1fed4a7cf46f098eb24d)), closes [#6875](https://github.com/verstak-ai/skills/issues/6875)


### Bug Fixes

* **bb:** detaching a seat by hand also discards the frames it still owed its thread, even one on its way ([#516](https://github.com/verstak-ai/skills/issues/516)) ([7587f78](https://github.com/verstak-ai/skills/commit/7587f7872e2f842e28974a7bb239f26f9dfe9d09)), closes [#6875](https://github.com/verstak-ai/skills/issues/6875)
* switching on the bridge orchestrator names the adapter and harness, and its texts cover BB, Orca and the bridge's own process alike ([#515](https://github.com/verstak-ai/skills/issues/515)) ([9c29008](https://github.com/verstak-ai/skills/commit/9c29008106efdd95cbc585dcd5004cf0f1d87870)), closes [#6875](https://github.com/verstak-ai/skills/issues/6875)

## [4.17.3](https://github.com/verstak-ai/skills/compare/v4.17.2...v4.17.3) (2026-12-22)


### Bug Fixes

* AGENTS.md set up by the method stays under the harnesses' byte limits ([#509](https://github.com/verstak-ai/skills/issues/509)) ([04e6b90](https://github.com/verstak-ai/skills/commit/04e6b90b4a661373ca3f175764778b9f4fc89c7a))
* **codex:** the bridge answers Codex's handshake before the sign-in, so a session opens without login or network ([#511](https://github.com/verstak-ai/skills/issues/511)) ([5512610](https://github.com/verstak-ai/skills/commit/551261030f22c2250c58be8464aac0c6280277fe))

## [4.17.2](https://github.com/verstak-ai/skills/compare/v4.17.1...v4.17.2) (2026-12-22)


### Bug Fixes

* a session gets only the repository rules marked slice:agents ([#506](https://github.com/verstak-ai/skills/issues/506)) ([ccf734b](https://github.com/verstak-ai/skills/commit/ccf734bb76ba6e8c3c2d42a894bc2dc9a50171f5))
* an unmarked holon is told apart from one with no working rules ([#508](https://github.com/verstak-ai/skills/issues/508)) ([bdf1617](https://github.com/verstak-ai/skills/commit/bdf1617a6b2fe46d375d386316f7b9ac133035b2))

## [4.17.1](https://github.com/verstak-ai/skills/compare/v4.17.0...v4.17.1) (2026-12-22)


### Bug Fixes

* **bb:** the BB plugin is named verstak, installs from GitHub with one command and holds frames while a thread is busy ([#502](https://github.com/verstak-ai/skills/issues/502)) ([c15b772](https://github.com/verstak-ai/skills/commit/c15b772ce20760c0503f33475328bdd624fe50b5))
* **bb:** two seats of one thread wake it once, and one refused frame no longer splits the later ones ([#505](https://github.com/verstak-ai/skills/issues/505)) ([9c24a30](https://github.com/verstak-ai/skills/commit/9c24a3051284f62fd0943922f99113b7dde5b4be))

## [4.17.0](https://github.com/verstak-ai/skills/compare/v4.16.0...v4.17.0) (2026-12-22)


### Features

* keep a repository's rules and reality checks in its holon, not in AGENTS.md ([#497](https://github.com/verstak-ai/skills/issues/497)) ([792bd9d](https://github.com/verstak-ai/skills/commit/792bd9d72b0b0d0fce977fe012e50a0857a9d2e5)), closes [#6753](https://github.com/verstak-ai/skills/issues/6753)
* queue BB wakeups without blocking agy and sync the bridge core ([#500](https://github.com/verstak-ai/skills/issues/500)) ([ef7d93a](https://github.com/verstak-ai/skills/commit/ef7d93a6a4fb5dbd97a5f200e4bb54a838fc4d19))


### Bug Fixes

* guard repeated BB frames and check repository ownership before acceptance ([#501](https://github.com/verstak-ai/skills/issues/501)) ([b1bac7e](https://github.com/verstak-ai/skills/commit/b1bac7eb185049fa3092f04486c1e35d3f8c90a1))
* route Chief of Staff and architect requests through the available tools ([#499](https://github.com/verstak-ai/skills/issues/499)) ([6429876](https://github.com/verstak-ai/skills/commit/64298760e6448df2ea311e0feb66713141acbd0e))

## [4.16.0](https://github.com/verstak-ai/skills/compare/v4.15.1...v4.16.0) (2026-12-12)


### Features

* **mediators:** sync v8.31.0 narrow mediator core and add oracle, collab, work methods ([#494](https://github.com/verstak-ai/skills/issues/494)) ([4625915](https://github.com/verstak-ai/skills/commit/4625915e1dc0244503c52e033bf4d9f1fb3c91b1))

## [4.15.1](https://github.com/verstak-ai/skills/compare/v4.15.0...v4.15.1) (2026-12-11)


### Bug Fixes

* the bridge core synced to the sibling's 8.27.1 — prepare keeps a project's post-push gates and works in a linked worktree; writing to the person names who is entitled to answer, delivery is not reading, a product graph's vimarsha has no human addressee ([#492](https://github.com/verstak-ai/skills/issues/492)) ([0b32ecb](https://github.com/verstak-ai/skills/commit/0b32ecbcf3163b645c10d255e70121ef20252e2b))

## [4.15.0](https://github.com/verstak-ai/skills/compare/v4.14.0...v4.15.0) (2026-12-10)


### Features

* align dissolved — folders attach by .verstak.yaml through onboarding and prepare, an AGENTS.md only on request, dsh and Antigravity in the delivery, writing to the person by kind, cases and cards in their own reference; the bridge core synced to the sibling's 8.27.0 ([#489](https://github.com/verstak-ai/skills/issues/489)) ([3640fdc](https://github.com/verstak-ai/skills/commit/3640fdc59c53eaf4c8ad8fed2094166e941ba307))


### Bug Fixes

* the build-check fixture carries the dsh plugin and the Antigravity hook ([#491](https://github.com/verstak-ai/skills/issues/491)) ([0d6ce11](https://github.com/verstak-ai/skills/commit/0d6ce11e1b92a6b321ffd43a11fb938424d7c383))

## [4.14.0](https://github.com/verstak-ai/skills/compare/v4.13.0...v4.14.0) (2026-12-10)


### Features

* folders attach by .verstak.yaml and the bridge core synced to the sibling's 8.26.0 — the old cover carried over, hooks and the memory guard from the delivery, the slice:reality guard and graph standards, the orchestrator without a window; align on the person's word only, no contract counter ([#487](https://github.com/verstak-ai/skills/issues/487)) ([0e4fa1b](https://github.com/verstak-ai/skills/commit/0e4fa1b46013fd6de2cbe204d31c358c01c8e52a))

## [4.13.0](https://github.com/verstak-ai/skills/compare/v4.12.0...v4.13.0) (2026-12-09)


### Features

* the bridge core synced to the sibling's 8.25.0 — api doors on /&lt;area&gt;/v1 (api &gt;=0.219.0), a call taken before launch, the word held to the end of holding ([#485](https://github.com/verstak-ai/skills/issues/485)) ([27ec9ef](https://github.com/verstak-ai/skills/commit/27ec9ef434a3198b6a3f0099b0f651502d6e5a81))

## [4.12.0](https://github.com/verstak-ai/skills/compare/v4.11.0...v4.12.0) (2026-12-09)


### Features

* the bridge core synced to the sibling's 8.24.0 — process ends, archive as stop, api area modules behind check-api-paths, compaction confirmed first; the corpus takes the role asked of a setter, the lead's word over an overload split, branch -D by the merge sign, review trees outside the repo ([#483](https://github.com/verstak-ai/skills/issues/483)) ([b06cfdc](https://github.com/verstak-ai/skills/commit/b06cfdc13c1cac4c1a4270e8e809ba3be577e4a5))

## [4.11.0](https://github.com/verstak-ai/skills/compare/v4.10.0...v4.11.0) (2026-12-09)


### Features

* the bridge core synced to the sibling's 8.23.0 — session_ended and named sessions, OpenCode continuation, an incomplete orchestrator tact leads the other graphs; the corpus takes Red before code, woven with two exemplars, a kriya's sides among live phenomena, the Architect rung by the asker's holon ([#481](https://github.com/verstak-ai/skills/issues/481)) ([051c1d6](https://github.com/verstak-ai/skills/commit/051c1d64f1a3d6f70f7f4af7483c7f83f2032a41))

## [4.10.0](https://github.com/verstak-ai/skills/compare/v4.9.1...v4.10.0) (2026-12-05)


### Features

* the bridge core synced to the sibling's 8.20.0 — missed hints ride the seat's wake, a satellite's session is graph and case; the corpus takes a case's subject, a forwarded word's author, care debt in quiet time and the canvas's reading ([#479](https://github.com/verstak-ai/skills/issues/479)) ([3e5b872](https://github.com/verstak-ai/skills/commit/3e5b8728804cd77e00af58c7d017c0f010c8ccfd))


### Bug Fixes

* release 4.10.0 review — foreman's board names no retired channel argument; CHECKS integrity now, care debt in quiet time; the leave word promises no automatic leave ([#480](https://github.com/verstak-ai/skills/issues/480)) ([7f37c6f](https://github.com/verstak-ai/skills/commit/7f37c6fd2f18d5ec2b8b16e60be9ce92ddd3f556))
* the corpus catches up with the bridge core — no automatic leave, the child's end by child_ended, the turn word's reader, the repeated-push word, foreman's account board, establish-mcp's closing summary in one home ([#476](https://github.com/verstak-ai/skills/issues/476)) ([25dca96](https://github.com/verstak-ai/skills/commit/25dca961cc7dca2069b9a1d3fc4328e1492d7819))
* writing names versions, releases, PRs and case numbers as provenance with the next-release probe; foreman orders the readings of the work's state ([#478](https://github.com/verstak-ai/skills/issues/478)) ([52942a5](https://github.com/verstak-ai/skills/commit/52942a5e13c2751c636c7cb36497aef9d6951bf2))

## [4.9.1](https://github.com/verstak-ai/skills/compare/v4.9.0...v4.9.1) (2026-12-01)


### Bug Fixes

* the bridge core synced to the sibling's 8.17.1 — the OpenCode plugin keeps the delivery's MCP entry while it has no bridge; a card's repeat is muted only for the card answered ([#474](https://github.com/verstak-ai/skills/issues/474)) ([7f0289e](https://github.com/verstak-ai/skills/commit/7f0289e0c0fadf2a3af8db4ae177ed832d6e36f0))

## [4.9.0](https://github.com/verstak-ai/skills/compare/v4.8.2...v4.9.0) (2026-12-01)


### Features

* the bridge core synced to the sibling's 8.17.0 — quiet watchdogs on read, own and left-case frames; doctor sees Antigravity; update lays a lagging OpenCode plugin; a reply line under every direct word ([#472](https://github.com/verstak-ai/skills/issues/472)) ([6e937b0](https://github.com/verstak-ai/skills/commit/6e937b04610416f29cdcf328fe8e346fd5882aea))

## [4.8.2](https://github.com/verstak-ai/skills/compare/v4.8.1...v4.8.2) (2026-12-01)


### Bug Fixes

* setup ends in plain words — who signed in, one memory, how to connect the project; subagent tools: list and the Codex app's node path ([#468](https://github.com/verstak-ai/skills/issues/468)) ([96749d3](https://github.com/verstak-ai/skills/commit/96749d31e1dede08da58e5d9634eb2ca376fa71b))
* the subagent tools: check probes a graph read its entry keeps; establish-mcp leaves align to the door's Survey ([#471](https://github.com/verstak-ai/skills/issues/471)) ([7a64183](https://github.com/verstak-ai/skills/commit/7a64183e158961beb504d9d1442341b923fa510d))
* unwitnessed setup steps narrowed — the subagent tools: step names its check, the Codex app's node error points to doctor's fix ([#470](https://github.com/verstak-ai/skills/issues/470)) ([9a05309](https://github.com/verstak-ai/skills/commit/9a05309117f87f5af8af6d1a69f8dbd184351680))

## [4.8.1](https://github.com/verstak-ai/skills/compare/v4.8.0...v4.8.1) (2026-11-28)


### Bug Fixes

* the bridge core synced to the sibling's 8.16.9 — an OpenCode session moved to another folder keeps one seat; foreman reads the whole board without all=true ([#466](https://github.com/verstak-ai/skills/issues/466)) ([446e2c2](https://github.com/verstak-ai/skills/commit/446e2c2ecae4936691f4bf3b6594715385fcc76e))

## [4.8.0](https://github.com/verstak-ai/skills/compare/v4.7.0...v4.8.0) (2026-11-27)


### Features

* release, rollout and catch-up lines in code-work and lead; surface snapshot from nks-mcp 0.159.3 ([#464](https://github.com/verstak-ai/skills/issues/464)) ([1d57409](https://github.com/verstak-ai/skills/commit/1d57409d0d4c83794573f3073b88cf9c568c43c5))


### Bug Fixes

* a release case stays open for its rollout and catch-up; the catch-up line is written by whoever moves the modes ([#465](https://github.com/verstak-ai/skills/issues/465)) ([7743556](https://github.com/verstak-ai/skills/commit/774355696b81abbcd47cbf9b4a79afe69fdb3f98))
* the bridge core synced to the sibling's 8.16.6 — no reconnect volley after an mcp restart or a self-update ([#462](https://github.com/verstak-ai/skills/issues/462)) ([6fc8b18](https://github.com/verstak-ai/skills/commit/6fc8b18e52b73318e342d124a24de1220c9dc7cd))

## [4.7.0](https://github.com/verstak-ai/skills/compare/v4.6.0...v4.7.0) (2026-11-26)


### Features

* the bridge core synced to the sibling's 8.16.5 — no reconnect volley, bounded calls on session turnover, a bare seat name is a seat address ([#460](https://github.com/verstak-ai/skills/issues/460)) ([a62809f](https://github.com/verstak-ai/skills/commit/a62809fd1d00979c3df0834ef70ec41591028959))

## [4.6.0](https://github.com/verstak-ai/skills/compare/v4.5.1...v4.6.0) (2026-11-18)


### Features

* the intake target may point to a described way, read before intake; a canvas is let in by its cards, groups and arrows ([#458](https://github.com/verstak-ai/skills/issues/458)) ([1705f59](https://github.com/verstak-ai/skills/commit/1705f596a7912cacf1def9b4c29cda7b247912c8))


### Bug Fixes

* a thread finds the target's way on the card itself and a way never lifts the guards; a canvas arrow becomes a link only where an allowed type carries it ([#459](https://github.com/verstak-ai/skills/issues/459)) ([aefd6e5](https://github.com/verstak-ai/skills/commit/aefd6e5fbfb47ece76235aa63e6c73dbec8a28c3))
* intake offers even a single remembered target, the tasker carries the person's choice, and a thread with no chosen target writes nothing ([#456](https://github.com/verstak-ai/skills/issues/456)) ([d87c058](https://github.com/verstak-ai/skills/commit/d87c058e856e871e6bc1d53a2fa6a409d4fb5ebc))

## [4.5.1](https://github.com/verstak-ai/skills/compare/v4.5.0...v4.5.1) (2026-11-17)


### Bug Fixes

* intake says the person chooses the target among remembered ones, never the text or the agent; the one-pass thread runs with its target already chosen ([#454](https://github.com/verstak-ai/skills/issues/454)) ([bcaddae](https://github.com/verstak-ai/skills/commit/bcaddaec8db948c8900add61bb764b38ed693b8d))

## [4.5.0](https://github.com/verstak-ai/skills/compare/v4.4.0...v4.5.0) (2026-11-16)


### Features

* the bridge core synced to the sibling's 8.10.0 — the orchestrator reads launcher descriptions from the card, not a raw body ([#452](https://github.com/verstak-ai/skills/issues/452)) ([039a51a](https://github.com/verstak-ai/skills/commit/039a51ad7cbe423a5a86d2c98d8d6859f638eeb5))

## [4.4.0](https://github.com/verstak-ai/skills/compare/v4.3.0...v4.4.0) (2026-11-16)


### Features

* the bridge core synced to the sibling's 8.9.0 — graph reads stand outside OpenCode's code mode; a body is taken byte for byte as the look tool says ([#451](https://github.com/verstak-ai/skills/issues/451)) ([fff23c2](https://github.com/verstak-ai/skills/commit/fff23c281177a3a2cf9d1102f540c74d7e5ffae3))


### Bug Fixes

* a reading tool's answer comes back whole — no raw body read before an edit, no slicing the card in a script ([#449](https://github.com/verstak-ai/skills/issues/449)) ([e38f417](https://github.com/verstak-ai/skills/commit/e38f417ae3fcac4a08691ab61cb850def5ee8ee9))

## [4.3.0](https://github.com/verstak-ai/skills/compare/v4.2.0...v4.3.0) (2026-11-15)


### Features

* intake keeps external text as content, finds a repeated source first, and runs a forwarded message in one pass ([#446](https://github.com/verstak-ai/skills/issues/446)) ([56cba05](https://github.com/verstak-ai/skills/commit/56cba051a7d6cbdc6e24aaae48d47c8fb7fdc6c4))
* minding names the intake target — where forwarded text may be let in, its slice and the three keys that leave mind ([#445](https://github.com/verstak-ai/skills/issues/445)) ([a364d91](https://github.com/verstak-ai/skills/commit/a364d9175c8f722a0bbbe90a75416503676bccc9))


### Bug Fixes

* the door names when an invitation without launcher attrs is raised; the cover template points at the orchestrator's tree ([#443](https://github.com/verstak-ai/skills/issues/443)) ([e515451](https://github.com/verstak-ai/skills/commit/e515451a58eb8364ab6be773f94dfd39934b8071))
* the intake target is its own card, released targets stay off, one privacy boundary, and intake reads the user's targets ([#447](https://github.com/verstak-ai/skills/issues/447)) ([1fcd9f9](https://github.com/verstak-ai/skills/commit/1fcd9f9a3c1ff8628f762e971637e913cc217a44))

## [4.2.0](https://github.com/verstak-ai/skills/compare/v4.1.0...v4.2.0) (2026-11-14)


### Features

* the bridge core at Iskron 8.2.3 — a role raised in its home, locked orchestrator trees, the one-line marked brief ([#440](https://github.com/verstak-ai/skills/issues/440)) ([cd68347](https://github.com/verstak-ai/skills/commit/cd68347209dedf6fb804ff745e78f34b7f1a5114))


### Bug Fixes

* the manual Orca brief kept short, the cover pulled into the copy, the tree codes before any tree ([#442](https://github.com/verstak-ai/skills/issues/442)) ([bfe82d6](https://github.com/verstak-ai/skills/commit/bfe82d6e670d22eeac2dc3761a04ba0d92b267dc))

## [4.1.0](https://github.com/verstak-ai/skills/compare/v4.0.0...v4.1.0) (2026-11-13)


### Features

* the OpenCode plugin as an npm archive on each GitHub release, npm by trusted publishing ([#436](https://github.com/verstak-ai/skills/issues/436)) ([45b26e5](https://github.com/verstak-ai/skills/commit/45b26e582aec8a62acde649edba7c82d49a51c45))


### Bug Fixes

* role files by harness in the migrations; the harnesses attr written apart from the repository attr ([#434](https://github.com/verstak-ai/skills/issues/434)) ([85ebe60](https://github.com/verstak-ai/skills/commit/85ebe60cde674576436f8ea01baeda04e5f29625))
* the OpenCode package finds the bridge beside its plugin and is named by its release URL, as specified ([#439](https://github.com/verstak-ai/skills/issues/439)) ([ffccc5d](https://github.com/verstak-ai/skills/commit/ffccc5d0993f8b44b72743a99721ded7df616398))

## [4.0.0](https://github.com/verstak-ai/skills/compare/v3.45.0...v4.0.0) (2026-11-13)


### ⚠ BREAKING CHANGES

* bridge core from the sibling delivery v8.0.1 — the blocking question tool refused under our cover in both harnesses ([#431](https://github.com/verstak-ai/skills/issues/431))

### Features

* bridge core from the sibling delivery v8.0.1 — the blocking question tool refused under our cover in both harnesses ([#431](https://github.com/verstak-ai/skills/issues/431)) ([15f41f7](https://github.com/verstak-ai/skills/commit/15f41f761053bbba5ac82973f1c8fc050a7655b9))


### Bug Fixes

* both project question layers whatever the harness; an unused harness N/A for the cover ([#433](https://github.com/verstak-ai/skills/issues/433)) ([a7db2a3](https://github.com/verstak-ai/skills/commit/a7db2a3e82bf8e3fedaff1c8b20f810246b187bf))

## [3.45.0](https://github.com/verstak-ai/skills/compare/v3.44.2...v3.45.0) (2026-11-12)


### Features

* tasking by graph references and cards to the user from the path walked ([#426](https://github.com/verstak-ai/skills/issues/426)) ([12047f0](https://github.com/verstak-ai/skills/commit/12047f00b4095e079a0530af5fceb82124abbba8))
* the blocking question tool refused by the delivery and alignment; align contract 16 ([#427](https://github.com/verstak-ai/skills/issues/427)) ([0ec0132](https://github.com/verstak-ai/skills/commit/0ec0132c0b8a15831340b336f1f106c645dd8aef))


### Bug Fixes

* contract 16 waits for the live check; questions in words prepared from the path; one home for the refused picker ([#429](https://github.com/verstak-ai/skills/issues/429)) ([a317e75](https://github.com/verstak-ai/skills/commit/a317e75935f03ed446198ed191b37667b2c58472))

## [3.44.2](https://github.com/verstak-ai/skills/compare/v3.44.1...v3.44.2) (2026-11-12)


### Bug Fixes

* bridge core from the sibling delivery v7.39.1 — Orca admitted by its declared commands ([#423](https://github.com/verstak-ai/skills/issues/423)) ([0170e18](https://github.com/verstak-ai/skills/commit/0170e18f76be2e5c6957dc927baa1928536c2f76))

## [3.44.1](https://github.com/verstak-ai/skills/compare/v3.44.0...v3.44.1) (2026-11-12)


### Bug Fixes

* the assistant's permission boundary covers passing on the user's word; the Companion's own case is the house's ([#421](https://github.com/verstak-ai/skills/issues/421)) ([55a7c47](https://github.com/verstak-ai/skills/commit/55a7c47aa5d872c5910ebb58b55cd1157375ba79))

## [3.44.0](https://github.com/verstak-ai/skills/compare/v3.43.0...v3.44.0) (2026-11-11)


### Features

* bridge core from the sibling delivery v7.39.0 — compaction write gate and stale-skill catch-up ([#418](https://github.com/verstak-ai/skills/issues/418)) ([33175c3](https://github.com/verstak-ai/skills/commit/33175c3b8cba562ac804259910eaf4839bc813d3))


### Bug Fixes

* recovery from a blocked skill catch-up; the context confirmation takes no other argument ([#420](https://github.com/verstak-ai/skills/issues/420)) ([8aa0b9c](https://github.com/verstak-ai/skills/commit/8aa0b9c8a60459d607700c2de64d76e479106b58))

## [3.43.0](https://github.com/verstak-ai/skills/compare/v3.42.0...v3.43.0) (2026-11-10)


### Features

* bridge core from the sibling delivery v7.38.1 — open-cards snapshot, clock notices, a timed-out clone still running ([#413](https://github.com/verstak-ai/skills/issues/413)) ([1b531b9](https://github.com/verstak-ai/skills/commit/1b531b9790a562e91dc78c64260b1687d963fd0e))


### Bug Fixes

* a repeated card is a reminder, not a duplicate; a one-off ask is a card ([#415](https://github.com/verstak-ai/skills/issues/415)) ([743df6a](https://github.com/verstak-ai/skills/commit/743df6a53a1d70cf56dc57f7468c6ad9857f92d3))

## [3.42.0](https://github.com/verstak-ai/skills/compare/v3.41.0...v3.42.0) (2026-11-10)


### Features

* a handover is a take card; taking control by a fan of cards; standard deputy; align contract 15 ([#408](https://github.com/verstak-ai/skills/issues/408)) ([0fac0e7](https://github.com/verstak-ai/skills/commit/0fac0e79f42f32fe47b303b06163a21e64be8351))
* bridge core from the sibling delivery v7.38.0 — the orchestrator clones an unknown repository ([#409](https://github.com/verstak-ai/skills/issues/409)) ([f888134](https://github.com/verstak-ai/skills/commit/f8881342777b8cb2349d53a827eee2e32134d2da))


### Bug Fixes

* a take card is answered by every role and the watch; contract 15 re-projects all nine role files ([#411](https://github.com/verstak-ai/skills/issues/411)) ([b97f682](https://github.com/verstak-ai/skills/commit/b97f682e5e581dd11ffbbdabf4d8508ef2efbb80))

## [3.41.0](https://github.com/verstak-ai/skills/compare/v3.40.0...v3.41.0) (2026-11-10)


### Features

* deputy post and the quiet tact's step (move contract points 6 and 7); align contract 14 ([#405](https://github.com/verstak-ai/skills/issues/405)) ([38b8189](https://github.com/verstak-ai/skills/commit/38b81894d39143eec21e6b74e419df969f6733ed))

## [3.40.0](https://github.com/verstak-ai/skills/compare/v3.39.1...v3.40.0) (2026-11-10)


### Features

* parity with the sibling — connector fallback, quota stop, addressing the person, telos review, recall and twenty-odd inner contradictions ([#403](https://github.com/verstak-ai/skills/issues/403)) ([ec0d21b](https://github.com/verstak-ai/skills/commit/ec0d21b771e312ce32f9e247a398943d8680a817))

## [3.39.1](https://github.com/verstak-ai/skills/compare/v3.39.0...v3.39.1) (2026-11-10)


### Bug Fixes

* progress goes as a ledger line; say only addressed for an answer or act; the person gets a card ([#400](https://github.com/verstak-ai/skills/issues/400)) ([61b9de7](https://github.com/verstak-ai/skills/commit/61b9de7210821f0657af7ec90213373d072af492))

## [3.39.0](https://github.com/verstak-ai/skills/compare/v3.38.1...v3.39.0) (2026-11-10)


### Features

* bridge core v7.37.0 — orchestrator raises by launcher attrs; spawned-for taken/held ([#398](https://github.com/verstak-ai/skills/issues/398)) ([ca79735](https://github.com/verstak-ai/skills/commit/ca79735ea53885e8799e817c74cee5c5b2904758))

## [3.38.1](https://github.com/verstak-ai/skills/compare/v3.38.0...v3.38.1) (2026-11-09)


### Bug Fixes

* align names the sign that the delivery replaced a repository's own ritual; one home for the rule ([#396](https://github.com/verstak-ai/skills/issues/396)) ([3379943](https://github.com/verstak-ai/skills/commit/33799438629051b1dea8bce3d822c6deb030dcee))

## [3.38.0](https://github.com/verstak-ai/skills/compare/v3.37.2...v3.38.0) (2026-11-09)


### Features

* bridge core v7.36.1 — spawned-for admission, contract support boundary 11/12 ([#394](https://github.com/verstak-ai/skills/issues/394)) ([cbb7566](https://github.com/verstak-ai/skills/commit/cbb7566b922a7b3272aa1d691711754e7f6e3f1a))

## [3.37.2](https://github.com/verstak-ai/skills/compare/v3.37.1...v3.37.2) (2026-11-09)


### Bug Fixes

* product-roadmap — a product's own graph is the product, no common root over its subsystems ([#392](https://github.com/verstak-ai/skills/issues/392)) ([18f6d4c](https://github.com/verstak-ai/skills/commit/18f6d4cd9d78a0991704639803f08fe6741f99cc))

## [3.37.1](https://github.com/verstak-ai/skills/compare/v3.37.0...v3.37.1) (2026-11-09)


### Bug Fixes

* methods level with the sibling's later fixes — posts, asking without joining, companion slice, receipts, watch, recall ([#391](https://github.com/verstak-ai/skills/issues/391)) ([313893d](https://github.com/verstak-ai/skills/commit/313893d77d4dd1bc32e0acda1bfd208cf1a44fa6))
* the person chooses the graph; agent roles belong to the repository, not people; no root holon ([#389](https://github.com/verstak-ai/skills/issues/389)) ([e379be5](https://github.com/verstak-ai/skills/commit/e379be5e429c76953726e2441015c9a93f7b512b))

## [3.37.0](https://github.com/verstak-ai/skills/compare/v3.36.1...v3.37.0) (2026-11-09)


### Features

* quiet by default — no invitation, no unasked align or onboarding, the skill loads only in repositories that chose verstak ([#386](https://github.com/verstak-ai/skills/issues/386)) ([a9fee54](https://github.com/verstak-ai/skills/commit/a9fee548ef249d800975bcbf00a062e19a931b2a))

## [3.36.1](https://github.com/verstak-ai/skills/compare/v3.36.0...v3.36.1) (2026-11-09)


### Bug Fixes

* align never lowers a newer cover and updates the delivery first; assistant lists cases by the role's board call ([#384](https://github.com/verstak-ai/skills/issues/384)) ([c0f5835](https://github.com/verstak-ai/skills/commit/c0f5835c2193656c3e5ad92b378cece671a98087))

## [3.36.0](https://github.com/verstak-ai/skills/compare/v3.35.6...v3.36.0) (2026-11-09)


### Features

* bridge core v7.36.0 and the corpus caught up with the sibling's 7.36.0 release ([#382](https://github.com/verstak-ai/skills/issues/382)) ([44a2841](https://github.com/verstak-ai/skills/commit/44a2841d50791a80dd323960f3c754ab22d5882c))

## [3.35.6](https://github.com/verstak-ai/skills/compare/v3.35.5...v3.35.6) (2026-11-09)


### Bug Fixes

* minding — a described person is a depicted role, not a graph user ([#380](https://github.com/verstak-ai/skills/issues/380)) ([b2aecb4](https://github.com/verstak-ai/skills/commit/b2aecb4417e28d018775dee1f1fbafa0c272b1b4))

## [3.35.5](https://github.com/verstak-ai/skills/compare/v3.35.4...v3.35.5) (2026-11-08)


### Bug Fixes

* corpus corrections confirmed in the sibling's 7.36 reading, projected ([#378](https://github.com/verstak-ai/skills/issues/378)) ([2bc13d7](https://github.com/verstak-ai/skills/commit/2bc13d7710f898a6dea5ad693a2b20be240c8687))

## [3.35.4](https://github.com/verstak-ai/skills/compare/v3.35.3...v3.35.4) (2026-11-08)


### Bug Fixes

* service words of 150–299 chars cut to their load-bearing lines (batch 2) ([#376](https://github.com/verstak-ai/skills/issues/376)) ([bd29d40](https://github.com/verstak-ai/skills/commit/bd29d40aaa6840c5bb45fd510e9b5118383cae87))

## [3.35.3](https://github.com/verstak-ai/skills/compare/v3.35.2...v3.35.3) (2026-11-08)


### Bug Fixes

* the longest service words cut to their load-bearing lines (batch 1) ([#374](https://github.com/verstak-ai/skills/issues/374)) ([e75c6cf](https://github.com/verstak-ai/skills/commit/e75c6cff6185e0ec86f50d8df47f469ecc0bfe6b))

## [3.35.2](https://github.com/verstak-ai/skills/compare/v3.35.1...v3.35.2) (2026-11-08)


### Bug Fixes

* bridge core at the sibling's v7.35.3 — a satellite's revoke in a short graph is not sent twice ([#372](https://github.com/verstak-ai/skills/issues/372)) ([b0d3422](https://github.com/verstak-ai/skills/commit/b0d34225f939d427b8483956b3deed98633a8b77))

## [3.35.1](https://github.com/verstak-ai/skills/compare/v3.35.0...v3.35.1) (2026-11-08)


### Bug Fixes

* a rule from the personal slice may be cited in a case it describes, never in the graph or commits ([#370](https://github.com/verstak-ai/skills/issues/370)) ([8ff4a0e](https://github.com/verstak-ai/skills/commit/8ff4a0e1d240cb30061ccf80b6c9929906e8826d))

## [3.35.0](https://github.com/verstak-ai/skills/compare/v3.34.5...v3.35.0) (2026-11-07)


### Features

* the human's rules from mind come with the seat's answer, after a compaction and at a subagent's launch (core at iskron v7.35.0) ([#367](https://github.com/verstak-ai/skills/issues/367)) ([d69e6d3](https://github.com/verstak-ai/skills/commit/d69e6d30ef32283469019bba6e450dc5085ab36f))


### Bug Fixes

* a seatless compaction word reads the slice itself; mind patterns pinned to the English server's observed prose ([#369](https://github.com/verstak-ai/skills/issues/369)) ([f1171f0](https://github.com/verstak-ai/skills/commit/f1171f0f952746a5e7a8b6c9ec05369b796087eb))

## [3.34.5](https://github.com/verstak-ai/skills/compare/v3.34.4...v3.34.5) (2026-11-07)


### Bug Fixes

* a posed_to vimarsha may wait long in Claude Code and Codex — the methods say so ([#366](https://github.com/verstak-ai/skills/issues/366)) ([d6e615b](https://github.com/verstak-ai/skills/commit/d6e615b7b33e67a35ff028c130afc55047af24f2))
* bridge core at the sibling's v7.34.2 — a question to the role comes in the next context, without interrupting the turn ([#364](https://github.com/verstak-ai/skills/issues/364)) ([7e8412a](https://github.com/verstak-ai/skills/commit/7e8412ae93d27b1d74d8d80130661103f1c5db62))

## [3.34.4](https://github.com/verstak-ai/skills/compare/v3.34.3...v3.34.4) (2026-11-07)


### Bug Fixes

* bridge core at the sibling's v7.34.1 — in OpenCode the service text rides the system context, the person's first word stays as typed ([#362](https://github.com/verstak-ai/skills/issues/362)) ([3f1efcc](https://github.com/verstak-ai/skills/commit/3f1efcc22b9f0a53d16648ae4ee9ad7adac0485e))

## [3.34.3](https://github.com/verstak-ai/skills/compare/v3.34.2...v3.34.3) (2026-11-07)


### Bug Fixes

* hook words cut to their load-bearing lines — start, seat, push, merge, turn end, compaction ([#360](https://github.com/verstak-ai/skills/issues/360)) ([15db41b](https://github.com/verstak-ai/skills/commit/15db41ba3625924b19a120605670de38cdb37b20))

## [3.34.2](https://github.com/verstak-ai/skills/compare/v3.34.1...v3.34.2) (2026-11-06)


### Bug Fixes

* a kriya's trace also runs forward; align defers the person's role binding to onboarding's rule ([#357](https://github.com/verstak-ai/skills/issues/357)) ([60c1c3d](https://github.com/verstak-ai/skills/commit/60c1c3de6f7a511e8e1a5ea4f525e846c5c9ee97))
* a kriya's trace runs backward only; downstream is traced from its utpatti phenomenon ([#359](https://github.com/verstak-ai/skills/issues/359)) ([7d26f26](https://github.com/verstak-ai/skills/commit/7d26f26b92ddc734f2ded06cde6a1db28be3d42e))

## [3.34.1](https://github.com/verstak-ai/skills/compare/v3.34.0...v3.34.1) (2026-11-06)


### Bug Fixes

* bridge core at the sibling's v7.34.0 — prepare rewrites a guard in older words; revoking by channel id no longer revokes your own seat ([#355](https://github.com/verstak-ai/skills/issues/355)) ([fa8c86f](https://github.com/verstak-ai/skills/commit/fa8c86f8876f2ebb32594193b57a8f44bf92a1c9))

## [3.34.0](https://github.com/verstak-ai/skills/compare/v3.33.3...v3.34.0) (2026-11-06)


### Features

* bridge core at iskron v7.33.0 — compact counts for readers that declare them, English words for counts and stale batches ([#353](https://github.com/verstak-ai/skills/issues/353)) ([b13cc86](https://github.com/verstak-ai/skills/commit/b13cc8666ba61aa3ff1614bc2da4def32021046a))

## [3.33.3](https://github.com/verstak-ai/skills/compare/v3.33.2...v3.33.3) (2026-11-06)


### Bug Fixes

* the door carries the personal-slice call in its Start; door-start keeps the other states ([#350](https://github.com/verstak-ai/skills/issues/350)) ([e1fa87e](https://github.com/verstak-ai/skills/commit/e1fa87ec9d6ea3fbb47d215825e38e343ea6288a))

## [3.33.2](https://github.com/verstak-ai/skills/compare/v3.33.1...v3.33.2) (2026-11-06)


### Bug Fixes

* a work-order word goes to mind from its record, never the summary alone ([#349](https://github.com/verstak-ai/skills/issues/349)) ([a6420fa](https://github.com/verstak-ai/skills/commit/a6420faaf26710212db36427ef9e0bdccd88c047))
* after a compaction the root writes to mind a standing work-order word only the summary still holds ([#346](https://github.com/verstak-ai/skills/issues/346)) ([0eabcd8](https://github.com/verstak-ai/skills/commit/0eabcd87f9c5ccba9e16ebe8033c50662ae3f8b8))
* the compaction summary keeps the user's standing work-order words; the write after it routes by minding ([#348](https://github.com/verstak-ai/skills/issues/348)) ([9b52303](https://github.com/verstak-ai/skills/commit/9b52303e5674f86cd59e7503ebf440f81c9f0c23))

## [3.33.1](https://github.com/verstak-ai/skills/compare/v3.33.0...v3.33.1) (2026-11-06)


### Bug Fixes

* a word on how agents work goes to the user's mind in the same move; after a compaction the root re-reads the agents slice ([#341](https://github.com/verstak-ai/skills/issues/341)) ([c80eed7](https://github.com/verstak-ai/skills/commit/c80eed7b22e6f47bcc0e5aea824be87f8bdcfb33))
* a word received in a case that carries how agents work goes to the user's mind ([#343](https://github.com/verstak-ai/skills/issues/343)) ([be1ca16](https://github.com/verstak-ai/skills/commit/be1ca1641906f10a18a0f41e0fbec19eae19a153))
* only a standing word on work order goes to mind; after compaction the personal slice is re-read through the door's start ([#344](https://github.com/verstak-ai/skills/issues/344)) ([4ad6c13](https://github.com/verstak-ai/skills/commit/4ad6c13aae2ca083ca79be48b1d6f02e734edd78))
* the door writes a received work-order word to mind only when it is the user's own and standing ([#345](https://github.com/verstak-ai/skills/issues/345)) ([857e7b0](https://github.com/verstak-ai/skills/commit/857e7b0004de496f66c4a8d1fe90bed2e3fd8e2b))

## [3.33.0](https://github.com/verstak-ai/skills/compare/v3.32.2...v3.33.0) (2026-11-06)


### Features

* align contract 12 — trimmed template and method; a refresh cuts retellings in an existing AGENTS.md ([#333](https://github.com/verstak-ai/skills/issues/333)) ([6e30189](https://github.com/verstak-ai/skills/commit/6e30189db517fa90f12502402a45be7e49133f69))


### Bug Fixes

* a contract 12 refresh replaces the old guard words; cross-instance consumers keep their row ([#338](https://github.com/verstak-ai/skills/issues/338)) ([da6c2a4](https://github.com/verstak-ai/skills/commit/da6c2a4fcd568273273910d6b38b8180527a9f88))
* a cross-instance consumer lives in Local overrides; a named holon with another repository is not overwritten ([#340](https://github.com/verstak-ai/skills/issues/340)) ([509fb26](https://github.com/verstak-ai/skills/commit/509fb26919ac35197a2a4f6cacad8801cf2990a2))
* align gaps the contract 12 probe found ([#339](https://github.com/verstak-ai/skills/issues/339)) ([a121c2d](https://github.com/verstak-ai/skills/commit/a121c2de98517c81d7f230dd21e91cddb38aeeea))
* align Step 7 closes the gaps its first run found; Layout allows a non-shipped map file ([#336](https://github.com/verstak-ai/skills/issues/336)) ([532cc51](https://github.com/verstak-ai/skills/commit/532cc51038bbf284ff409bec9a25af1fd1e89f2f))
* the memory guard no longer claims a prohibition stub ([#337](https://github.com/verstak-ai/skills/issues/337)) ([8225faf](https://github.com/verstak-ai/skills/commit/8225faf5a681026c88c5a40d3d2fab3dfdccc911))

## [3.32.2](https://github.com/verstak-ai/skills/compare/v3.32.1...v3.32.2) (2026-11-06)


### Bug Fixes

* a re-ask after a decline is a choice card with costs; a way's 'shall I?' waits ([#331](https://github.com/verstak-ai/skills/issues/331)) ([0877f02](https://github.com/verstak-ai/skills/commit/0877f025d3004ae18c2fee25fe9dd8cc07bead2e))

## [3.32.1](https://github.com/verstak-ai/skills/compare/v3.32.0...v3.32.1) (2026-11-06)


### Bug Fixes

* on pickup your own open questions are re-asked or taken back first; the graph told in plain words ([#328](https://github.com/verstak-ai/skills/issues/328)) ([0db8336](https://github.com/verstak-ai/skills/commit/0db83360904e47c8df8e3e7b2644fe4ed40a8075))

## [3.32.0](https://github.com/verstak-ai/skills/compare/v3.31.2...v3.32.0) (2026-11-06)


### Features

* a declined question is re-thought, never repeated; refusals in the product's words ([#326](https://github.com/verstak-ai/skills/issues/326)) ([1b5782b](https://github.com/verstak-ai/skills/commit/1b5782b23fd99d21d7b644124368f793e65adf40))

## [3.31.2](https://github.com/verstak-ai/skills/compare/v3.31.1...v3.31.2) (2026-11-06)


### Bug Fixes

* a way's task kriya carries the check in its outcome, so any agent asks first ([#324](https://github.com/verstak-ai/skills/issues/324)) ([8f8b958](https://github.com/verstak-ai/skills/commit/8f8b958a3f2eed758e3c225b467b444503e21071))

## [3.31.1](https://github.com/verstak-ai/skills/compare/v3.31.0...v3.31.1) (2026-11-05)


### Bug Fixes

* a way of doing carries the ways slice; the start slice brings their names ([#322](https://github.com/verstak-ai/skills/issues/322)) ([e7f00c8](https://github.com/verstak-ai/skills/commit/e7f00c84b083247c26642aa0723b5bb9d3ca10f2))

## [3.31.0](https://github.com/verstak-ai/skills/compare/v3.30.0...v3.31.0) (2026-11-05)


### Features

* minding keeps the person's way of doing a task and checks it before the next one ([#320](https://github.com/verstak-ai/skills/issues/320)) ([bcfa279](https://github.com/verstak-ai/skills/commit/bcfa279191af1e7b2f66ab6156541225456e1f55))

## [3.30.0](https://github.com/verstak-ai/skills/compare/v3.29.0...v3.30.0) (2026-11-04)


### Features

* help — help on the spot when the person asks how, or says it doesn't work ([#318](https://github.com/verstak-ai/skills/issues/318)) ([468b980](https://github.com/verstak-ai/skills/commit/468b980de42c3bda9021d74df2fc28f416fda2b6))

## [3.29.0](https://github.com/verstak-ai/skills/compare/v3.28.4...v3.29.0) (2026-11-04)


### Features

* relations before text — the read path named in every answer and acceptance ([#314](https://github.com/verstak-ai/skills/issues/314)) ([ba60ae6](https://github.com/verstak-ai/skills/commit/ba60ae678d0d21468039f0a9aec68e7204b6fed9))

## [3.28.4](https://github.com/verstak-ai/skills/compare/v3.28.3...v3.28.4) (2026-11-04)


### Bug Fixes

* a failed identity read blocks the binding in onboarding too ([#316](https://github.com/verstak-ai/skills/issues/316)) ([a5578db](https://github.com/verstak-ai/skills/commit/a5578dba6e50473fd36ac150bc2c7b17036a52e0))
* bridge core v7.31.1 — a push before a failing && step keeps its word ([#312](https://github.com/verstak-ai/skills/issues/312)) ([deaf8a7](https://github.com/verstak-ai/skills/commit/deaf8a7da0792dcd4c44b5bb98c4291754335e40))
* onboarding's role by name agrees with align and writing; the closing after the wizard ([#315](https://github.com/verstak-ai/skills/issues/315)) ([cbc4b94](https://github.com/verstak-ai/skills/commit/cbc4b9499379ecaf9a289d5d9bf39334bf193590))

## [3.28.3](https://github.com/verstak-ai/skills/compare/v3.28.2...v3.28.3) (2026-11-04)


### Bug Fixes

* onboarding binds a pre-made role only by the person's name ([#310](https://github.com/verstak-ai/skills/issues/310)) ([44faa60](https://github.com/verstak-ai/skills/commit/44faa60a83422c7148eedbe021b343f170210cba))

## [3.28.2](https://github.com/verstak-ai/skills/compare/v3.28.1...v3.28.2) (2026-11-04)


### Bug Fixes

* onboarding in the home opens and closes with fixed texts ([#308](https://github.com/verstak-ai/skills/issues/308)) ([7b1cfaa](https://github.com/verstak-ai/skills/commit/7b1cfaa313b530fe8ebf68533d6c5a812450d138))

## [3.28.1](https://github.com/verstak-ai/skills/compare/v3.28.0...v3.28.1) (2026-11-04)


### Bug Fixes

* onboarding in the home speaks before it reads ([#306](https://github.com/verstak-ai/skills/issues/306)) ([f698433](https://github.com/verstak-ai/skills/commit/f6984335b1f78f9ee1e7528e8795e5572e5e66bd))

## [3.28.0](https://github.com/verstak-ai/skills/compare/v3.27.1...v3.28.0) (2026-11-03)


### Features

* bridge core v7.31.0; foreman in a harness or the conversation home, stopping unneeded agents ([#303](https://github.com/verstak-ai/skills/issues/303)) ([383f4a1](https://github.com/verstak-ai/skills/commit/383f4a1153a4d0c295b2be2eb5d3b0cc71254218))


### Bug Fixes

* align names the quiet push's outcomes; foreman's home fork keeps the board ([#305](https://github.com/verstak-ai/skills/issues/305)) ([e59e0dd](https://github.com/verstak-ai/skills/commit/e59e0ddb6a54fd739a988eae4bb5bcb7c2a4a6c5))

## [3.27.1](https://github.com/verstak-ai/skills/compare/v3.27.0...v3.27.1) (2026-11-03)


### Bug Fixes

* align names the trunk push's merge word under the push switch ([#302](https://github.com/verstak-ai/skills/issues/302)) ([168edab](https://github.com/verstak-ai/skills/commit/168edab1d74bc273315d2b59c8fd9eabb5a14747))
* bridge core v7.30.1 — a quiet turn's end, a trunk push says the merge word ([#299](https://github.com/verstak-ai/skills/issues/299)) ([c037362](https://github.com/verstak-ai/skills/commit/c0373628d14b84d098f54cdb79fb1fd4ded0862b))
* cross-holon design goes to the architect's post as held; the quieter turn's end named ([#301](https://github.com/verstak-ai/skills/issues/301)) ([6d80911](https://github.com/verstak-ai/skills/commit/6d809117fbca96f50014cad55c0b65b503ca22b1))

## [3.27.0](https://github.com/verstak-ai/skills/compare/v3.26.1...v3.27.0) (2026-11-03)


### Features

* session rituals carried by the plugin, align contract 11 (core v7.30.0) ([#294](https://github.com/verstak-ai/skills/issues/294)) ([3881995](https://github.com/verstak-ai/skills/commit/38819956869c07b49e03296cfe8440f7ff5f9387))


### Bug Fixes

* check-js's fixture carries every released plugin hook ([#296](https://github.com/verstak-ai/skills/issues/296)) ([4e786f6](https://github.com/verstak-ai/skills/commit/4e786f61111418aa8f53a6d690d6701532c9099b))
* rituals by hand where no delivery carries them; an older delivery told per harness ([#297](https://github.com/verstak-ai/skills/issues/297)) ([dc75e8b](https://github.com/verstak-ai/skills/commit/dc75e8bc8185e120370e7ae7d9e266cf7ddc5288))

## [3.26.1](https://github.com/verstak-ai/skills/compare/v3.26.0...v3.26.1) (2026-11-02)


### Bug Fixes

* bridge core v7.29.1 — prepare puts no second hook beside a script-form one ([#291](https://github.com/verstak-ai/skills/issues/291)) ([9d87073](https://github.com/verstak-ai/skills/commit/9d870735e351c913f58f00a35ad90bcfbf6f2d06))
* prepare keeps a recognised script hook; the guard counts on a Write and Edit matcher ([#293](https://github.com/verstak-ai/skills/issues/293)) ([f6bd6eb](https://github.com/verstak-ai/skills/commit/f6bd6eb3dc3de99f8d7645059e90107c7b601e2f))

## [3.26.0](https://github.com/verstak-ai/skills/compare/v3.25.1...v3.26.0) (2026-11-02)


### Features

* align contract 10 — the verstak: cover block and the bridge's prepare (core v7.29.0) ([#286](https://github.com/verstak-ai/skills/issues/286)) ([dfc55bd](https://github.com/verstak-ai/skills/commit/dfc55bdabb4bb74dc74a356f132b6bff838ee96c))


### Bug Fixes

* align finds the owner role by the door's group rule ([#289](https://github.com/verstak-ai/skills/issues/289)) ([3d8df62](https://github.com/verstak-ai/skills/commit/3d8df629b512a478c151af76efc70d0e23175ee0))
* the owner role is where the agent role's group leads; a scripted hook is not doubled ([#288](https://github.com/verstak-ai/skills/issues/288)) ([0fd1daf](https://github.com/verstak-ai/skills/commit/0fd1daf88ec514458dc00963ef833e17dbeb2ffc))

## [3.25.1](https://github.com/verstak-ai/skills/compare/v3.25.0...v3.25.1) (2026-11-02)


### Bug Fixes

* a role made in advance is looked for among svatantra only ([#285](https://github.com/verstak-ai/skills/issues/285)) ([b97e16a](https://github.com/verstak-ai/skills/commit/b97e16aaf88886507c34447b56c6a09a62aee5be))
* an agent role is no candidate for a person's role; align and onboarding share one rule ([#284](https://github.com/verstak-ai/skills/issues/284)) ([1b58c9a](https://github.com/verstak-ai/skills/commit/1b58c9a7e4079e3bc472a4ac83e81c0746f97956))
* bridge core v7.28.1 — a held seat's record stays fresh; onboarding only offered where no sign of alignment is ([#282](https://github.com/verstak-ai/skills/issues/282)) ([df2ddd3](https://github.com/verstak-ai/skills/commit/df2ddd3e507ad6c4a0ae392335d9fd7249469f8c))

## [3.25.0](https://github.com/verstak-ai/skills/compare/v3.24.0...v3.25.0) (2026-11-02)


### Features

* onboarding is offered, not required; a role made in advance is found and bound on the person's word ([#278](https://github.com/verstak-ai/skills/issues/278)) ([9c2c8dd](https://github.com/verstak-ai/skills/commit/9c2c8dd0298b79f8c65420840ad509fc45d87206))


### Bug Fixes

* a declined onboarding offer doesn't stop alignment in a graph already chosen ([#281](https://github.com/verstak-ai/skills/issues/281)) ([ae56c0e](https://github.com/verstak-ai/skills/commit/ae56c0e4df4507dac1d2641159c99664ae850dfa))
* align and the door don't gate on onboarding; a declined offer stops only alignment ([#280](https://github.com/verstak-ai/skills/issues/280)) ([6259d80](https://github.com/verstak-ai/skills/commit/6259d800b447316fe5f021306f48eb407fb3ef1e))

## [3.24.0](https://github.com/verstak-ai/skills/compare/v3.23.0...v3.24.0) (2026-10-31)


### Features

* bridge core v7.28.0 — no console windows on Windows, the role back after a Claude Code compaction ([7580584](https://github.com/verstak-ai/skills/commit/7580584284913c12f58bc82b2486ef3825ebfd1f))
* OpenCode closes a stopped agent's window — the plugin archives its session and ends its client ([7580584](https://github.com/verstak-ai/skills/commit/7580584284913c12f58bc82b2486ef3825ebfd1f))


### Bug Fixes

* a child case opens with open_room alone, never with in_room ([7580584](https://github.com/verstak-ai/skills/commit/7580584284913c12f58bc82b2486ef3825ebfd1f))

## [3.23.0](https://github.com/verstak-ai/skills/compare/v3.22.0...v3.23.0) (2026-10-30)


### Features

* eight delegation roles — weaver, recaller, ingester; searcher removed; align contract 9 ([#272](https://github.com/verstak-ai/skills/issues/272)) ([aeb829f](https://github.com/verstak-ai/skills/commit/aeb829fc8b3778d57f7d2603087eeab53e1f0b29))


### Bug Fixes

* a subagent tries its satellite before concluding it has no bridge ([#270](https://github.com/verstak-ai/skills/issues/270)) ([5882963](https://github.com/verstak-ai/skills/commit/5882963f90333d397834d862a9c55c4cb16928da))
* ingester on the middle tier; reader and recaller carry no launch line ([#273](https://github.com/verstak-ai/skills/issues/273)) ([dbbca0d](https://github.com/verstak-ai/skills/commit/dbbca0d57a0862ee5f51f8fcf9b3770532e10123))

## [3.22.0](https://github.com/verstak-ai/skills/compare/v3.21.1...v3.22.0) (2026-10-30)


### Features

* bridge core v7.26.0 — a dead agent's seat closes with it, eviction only on the user's word ([#267](https://github.com/verstak-ai/skills/issues/267)) ([679bd31](https://github.com/verstak-ai/skills/commit/679bd31aaa61b93d7c589b2b68d97d2d58f09dcf))


### Bug Fixes

* a stop is not a dead token — the seat again only on the user's word ([#269](https://github.com/verstak-ai/skills/issues/269)) ([6e12691](https://github.com/verstak-ai/skills/commit/6e126913af853dafc8a5b80c7d4daed87e7d2253))

## [3.21.1](https://github.com/verstak-ai/skills/compare/v3.21.0...v3.21.1) (2026-10-29)


### Bug Fixes

* ask the user only after the ladder, a past decision is recorded; mid-code grounds from the graph ([#265](https://github.com/verstak-ai/skills/issues/265)) ([c965155](https://github.com/verstak-ai/skills/commit/c96515506a109e6a4a4dad1265194a0510e7fed6))

## [3.21.0](https://github.com/verstak-ai/skills/compare/v3.20.0...v3.21.0) (2026-10-29)


### Features

* the memory canon — a recall ladder, the forgetting method, a story with many doers ([#263](https://github.com/verstak-ai/skills/issues/263)) ([f4df471](https://github.com/verstak-ai/skills/commit/f4df471121b97f3e4519ce3ab24d22cc6fe9171b))


### Bug Fixes

* a repository with another delivery's stamp is not aligned unasked ([#261](https://github.com/verstak-ai/skills/issues/261)) ([b9cd044](https://github.com/verstak-ai/skills/commit/b9cd044dbcee6c4bc3be52342fb5eaf555b5855b))
* an empty search climbs the recall ladder; a story with many doers is woven by a subagent ([#264](https://github.com/verstak-ai/skills/issues/264)) ([2f05f8d](https://github.com/verstak-ai/skills/commit/2f05f8d64705f922e75b03b6231dea2a97246838))

## [3.20.0](https://github.com/verstak-ai/skills/compare/v3.19.2...v3.20.0) (2026-10-29)


### Features

* abandoned cases, the refutation canon and role files on the machine (align contract 8) ([#257](https://github.com/verstak-ai/skills/issues/257)) ([35b1c33](https://github.com/verstak-ai/skills/commit/35b1c33dd5adc44946136ced185454ef3bffb147))


### Bug Fixes

* review findings of candidate 3.20.0 — surface snapshot, answered cards, pins, receiving clones ([#259](https://github.com/verstak-ai/skills/issues/259)) ([2417c56](https://github.com/verstak-ai/skills/commit/2417c56103627932cb476669d1bb7724845bc5a6))
* second-round review of candidate 3.20.0 — gate tools exclude .worktrees, ack versus ok, placeholders ([#260](https://github.com/verstak-ai/skills/issues/260)) ([9c0b910](https://github.com/verstak-ai/skills/commit/9c0b910dc541438f939e454412976b0d9926953b))

## [3.19.2](https://github.com/verstak-ai/skills/compare/v3.19.1...v3.19.2) (2026-10-29)


### Bug Fixes

* **skills:** reconcile cited by pass; waking names every genre's open will ([#256](https://github.com/verstak-ai/skills/issues/256)) ([6eca1f1](https://github.com/verstak-ai/skills/commit/6eca1f1a0fc0290e2e4a5d6f2746ba77bc378a32))
* **skills:** review findings of 3.19.0 — six inherited prose defects ([#253](https://github.com/verstak-ai/skills/issues/253)) ([9988b3b](https://github.com/verstak-ai/skills/commit/9988b3bec28c075601afdf15e83ff886b028c767))
* **skills:** review nits of 3.18.x — person's kind, unknown readiness signs, CI reuse ([#255](https://github.com/verstak-ai/skills/issues/255)) ([b6b5ab8](https://github.com/verstak-ai/skills/commit/b6b5ab898f00935686a081e5b394ff1cf7267350))

## [3.19.1](https://github.com/verstak-ai/skills/compare/v3.19.0...v3.19.1) (2026-10-29)


### Bug Fixes

* **bridge:** the reply line under a person word is a full send, or names what is missing ([#251](https://github.com/verstak-ai/skills/issues/251)) ([6547fbe](https://github.com/verstak-ai/skills/commit/6547fbe4770d7782e181709f09a28ef546da0c6e))

## [3.19.0](https://github.com/verstak-ai/skills/compare/v3.18.2...v3.19.0) (2026-10-29)


### Features

* **bridge:** one dispatcher connection per daemon for every channel, the per-seat socket kept as the fallback (core 6f36bba0) ([ddccfe2](https://github.com/verstak-ai/skills/commit/ddccfe2166a264c2a45cf4fd60a8c130d606c95f))
* **bridge:** the reply line under a person's direct word from the window ([ddccfe2](https://github.com/verstak-ai/skills/commit/ddccfe2166a264c2a45cf4fd60a8c130d606c95f))


### Bug Fixes

* **bridge:** act_at in the seat's pulse; a usage snapshot over the tact limit is not sent ([ddccfe2](https://github.com/verstak-ai/skills/commit/ddccfe2166a264c2a45cf4fd60a8c130d606c95f))
* **opencode:** a first request with no cached tool list waits for the server's list ([ddccfe2](https://github.com/verstak-ai/skills/commit/ddccfe2166a264c2a45cf4fd60a8c130d606c95f))
* **writing:** a name too long for its emoji is shortened to its thesis ([ddccfe2](https://github.com/verstak-ai/skills/commit/ddccfe2166a264c2a45cf4fd60a8c130d606c95f))
* **writing:** a node's name starts with an emoji or a mark glyph ([#248](https://github.com/verstak-ai/skills/issues/248)) ([ae66f6d](https://github.com/verstak-ai/skills/commit/ae66f6db9d88e6d3804a2ad617b3025cf48b058f))
* **writing:** the leading emoji is the writer's duty; a long name loses words, not the emoji ([#250](https://github.com/verstak-ai/skills/issues/250)) ([2b2e035](https://github.com/verstak-ai/skills/commit/2b2e035b7f1cf7781c9f30809997cf0665fa18b0))

## [3.18.2](https://github.com/verstak-ai/skills/compare/v3.18.1...v3.18.2) (2026-10-28)


### Bug Fixes

* **onboarding:** name readiness by the labels the answer prints ([#246](https://github.com/verstak-ai/skills/issues/246)) ([e20d908](https://github.com/verstak-ai/skills/commit/e20d9083e9ae50941c9c88e653f5b90f019969e5))
* **onboarding:** never say the progress count as the person's progress ([#244](https://github.com/verstak-ai/skills/issues/244)) ([68939f6](https://github.com/verstak-ai/skills/commit/68939f6659dc4d7d9efb11f12d887fae365504bc))

## [3.18.1](https://github.com/verstak-ai/skills/compare/v3.18.0...v3.18.1) (2026-10-28)


### Bug Fixes

* **onboarding:** readiness by complete and items; a person's role always svatantra ([#240](https://github.com/verstak-ai/skills/issues/240)) ([d0f1cc5](https://github.com/verstak-ai/skills/commit/d0f1cc5fa507b1efc585dfb965b989d66465b487))
* **skills:** a person working in the graph is svatantra — scope it and name it at the call ([#243](https://github.com/verstak-ai/skills/issues/243)) ([86472e6](https://github.com/verstak-ai/skills/commit/86472e67d19f4cca1b680cb2e4684a3d0c93279f))

## [3.18.0](https://github.com/verstak-ai/skills/compare/v3.17.3...v3.18.0) (2026-10-27)


### Features

* adopt batch review and CI discipline in align contract 7 ([#236](https://github.com/verstak-ai/skills/issues/236)) ([4ddd521](https://github.com/verstak-ai/skills/commit/4ddd52152aa5aa990fd3ad374ec5fa0f63757236))
* **home:** full verstak catalogue in home/ — every skill but product-roadmap ([#238](https://github.com/verstak-ai/skills/issues/238)) ([32dfd87](https://github.com/verstak-ai/skills/commit/32dfd876367817b2f4616f8e5d534459ab56ebb5))


### Bug Fixes

* **home:** door contract line, home preface, verbatim fences, live pointers in onboarding ([#239](https://github.com/verstak-ai/skills/issues/239)) ([45567aa](https://github.com/verstak-ai/skills/commit/45567aa59ad9586dccfae4b2851ccd2f82bde59e))

## [3.17.3](https://github.com/verstak-ai/skills/compare/v3.17.2...v3.17.3) (2026-10-24)


### Bug Fixes

* **bridge:** sync core 9f3ec06d — seat graph canonical before register ([#234](https://github.com/verstak-ai/skills/issues/234)) ([a097fd6](https://github.com/verstak-ai/skills/commit/a097fd685c264494999703118a9393d166a93817))

## [3.17.2](https://github.com/verstak-ai/skills/compare/v3.17.1...v3.17.2) (2026-10-23)


### Bug Fixes

* a root session that finds personal memory missing provides it before reading the slice ([#232](https://github.com/verstak-ai/skills/issues/232)) ([f3a2faf](https://github.com/verstak-ai/skills/commit/f3a2faf40c39a9ce8dc7222473bac007fedea7ac))

## [3.17.1](https://github.com/verstak-ai/skills/compare/v3.17.0...v3.17.1) (2026-10-23)


### Bug Fixes

* a bare graph name only for a graph of your own; full address or rN otherwise ([#230](https://github.com/verstak-ai/skills/issues/230)) ([4ca670f](https://github.com/verstak-ai/skills/commit/4ca670f21e74db8735e0273a015724146afb6712))

## [3.17.0](https://github.com/verstak-ai/skills/compare/v3.16.0...v3.17.0) (2026-10-23)


### Features

* bridge core 09d31f55 — cover forms by language, verstak en form ([#221](https://github.com/verstak-ai/skills/issues/221)) ([63b7e28](https://github.com/verstak-ai/skills/commit/63b7e28b051d70ce11607131199795704ff8eda6))
* lead is its own method; roles and the steward seam; personal memory leaves AGENTS.md ([#227](https://github.com/verstak-ai/skills/issues/227)) ([bd7f390](https://github.com/verstak-ai/skills/commit/bd7f390c551d4d1374d9529e979f192203ecaaf7))
* leads hold contracts and effects; human questions as cards; graph address without a placeholder ([#223](https://github.com/verstak-ai/skills/issues/223)) ([1e6fe43](https://github.com/verstak-ai/skills/commit/1e6fe433eed43c623a7f24cfb525ba6b6c810c5f))


### Bug Fixes

* architecture's output is contracts; a contract yields an effect, a thing, or both ([#224](https://github.com/verstak-ai/skills/issues/224)) ([1808e6a](https://github.com/verstak-ai/skills/commit/1808e6a3b6908bbb9f9b6aaa7da6fe4eb22d6a12))
* read mind only once readiness shows this account's own graph ([#228](https://github.com/verstak-ai/skills/issues/228)) ([3e2edfb](https://github.com/verstak-ai/skills/commit/3e2edfb0aff8f263f3d5be21eced3599a8c4f4b3))
* the architect's goal is the architecture; reuse of the graph's fabric is the lead's to look for ([#225](https://github.com/verstak-ai/skills/issues/225)) ([553154f](https://github.com/verstak-ai/skills/commit/553154f63f7dae4d575cd251bde7d995017612bf))
* the start slice reads mind only on personal_mind state exactly present ([#229](https://github.com/verstak-ai/skills/issues/229)) ([3d73ddb](https://github.com/verstak-ai/skills/commit/3d73ddb43df07a6d803f07fd632de7e554bf8004))
* widgets leaves the delivery — the verstak.ai home carries its own ([#226](https://github.com/verstak-ai/skills/issues/226)) ([7f22d9a](https://github.com/verstak-ai/skills/commit/7f22d9a99cf4d4ab70d5cf889cf94ba5b648a99d))

## [3.16.0](https://github.com/verstak-ai/skills/compare/v3.15.0...v3.16.0) (2026-10-20)


### Features

* **verstak:** sync the bridge core to 4eede146; entry reads current nodes, onboarding counts the person's own move ([#218](https://github.com/verstak-ai/skills/issues/218)) ([f9d74cf](https://github.com/verstak-ai/skills/commit/f9d74cf10d38ec875b8d68b310f28d926f9932d6))

## [3.15.0](https://github.com/verstak-ai/skills/compare/v3.14.0...v3.15.0) (2026-10-20)


### Features

* resolve personal memory by identity and advance align contract ([#214](https://github.com/verstak-ai/skills/issues/214)) ([74728de](https://github.com/verstak-ai/skills/commit/74728deaf995905b9ca7b2f6351b7caff2882d87))

## [3.14.0](https://github.com/verstak-ai/skills/compare/v3.13.0...v3.14.0) (2026-10-20)


### Features

* **verstak:** sync the bridge core to f6efd85c — the role after compaction, a root without a cover seats in the same session ([#212](https://github.com/verstak-ai/skills/issues/212)) ([e7cb8c6](https://github.com/verstak-ai/skills/commit/e7cb8c6bf86c5c0ea8c1ccd0c9a563f2b4765552))

## [3.13.0](https://github.com/verstak-ai/skills/compare/v3.12.1...v3.13.0) (2026-10-19)


### Features

* **verstak:** telos check and re-assembly — the door's signal, assembly's review ([#210](https://github.com/verstak-ai/skills/issues/210)) ([2e035b4](https://github.com/verstak-ai/skills/commit/2e035b4c56a6ca37a63f7c5ea1068559da92a9ca))

## [3.12.1](https://github.com/verstak-ai/skills/compare/v3.12.0...v3.12.1) (2026-10-19)


### Bug Fixes

* **verstak:** a stop reaches only the seat it names — core synced to cd23015e ([#206](https://github.com/verstak-ai/skills/issues/206)) ([7152659](https://github.com/verstak-ai/skills/commit/715265992a69e52f1eb2b972dde0a41e730c1085))

## [3.12.0](https://github.com/verstak-ai/skills/compare/v3.11.1...v3.12.0) (2026-10-18)


### Features

* **verstak:** sync the bridge core to 0e44b1df and the onboarding fixes ([#204](https://github.com/verstak-ai/skills/issues/204)) ([81bbd25](https://github.com/verstak-ai/skills/commit/81bbd2555751b55b9192aeb709f27bab9b66a687))

## [3.11.1](https://github.com/verstak-ai/skills/compare/v3.11.0...v3.11.1) (2026-10-18)


### Bug Fixes

* **verstak:** subagent assignment case and closure follow the canon ([#202](https://github.com/verstak-ai/skills/issues/202)) ([891bb80](https://github.com/verstak-ai/skills/commit/891bb809e00706988cde4d250460e288b9078bb5))

## [3.11.0](https://github.com/verstak-ai/skills/compare/v3.10.0...v3.11.0) (2026-10-18)


### Features

* **verstak:** skills quality wave — one home per norm, teaching true to the tool surface ([#200](https://github.com/verstak-ai/skills/issues/200)) ([103eff4](https://github.com/verstak-ai/skills/commit/103eff40406f9e40f63771b66d99ec73edcebcfb))

## [3.10.0](https://github.com/verstak-ai/skills/compare/v3.9.0...v3.10.0) (2026-10-17)


### Features

* onboarding invited by the repository's own signs; a case line reports one movement ([#191](https://github.com/verstak-ai/skills/issues/191)) ([9f67897](https://github.com/verstak-ai/skills/commit/9f678972ecfe65edd2f1fd9b32f25dc0b7b3511f))


### Bug Fixes

* **bridge:** a case record of kind retract reads as a retracted answer ([#194](https://github.com/verstak-ai/skills/issues/194)) ([7aca6e1](https://github.com/verstak-ai/skills/commit/7aca6e1fd1988c35a9bc0dfc9bf7d8a8fcc2d682))

## [3.9.0](https://github.com/verstak-ai/skills/compare/v3.8.1...v3.9.0) (2026-10-17)


### Features

* **opencode:** a root session with no working graph is pointed at the onboarding method; core iskron v7.14.0 ([#189](https://github.com/verstak-ai/skills/issues/189)) ([7173b5f](https://github.com/verstak-ai/skills/commit/7173b5fea53a9ffb2031ca97d335921d8d15b944))

## [3.8.1](https://github.com/verstak-ai/skills/compare/v3.8.0...v3.8.1) (2026-10-17)


### Bug Fixes

* **bridge:** write the seat's hold record atomically — a reload under a race no longer loses the seat ([#187](https://github.com/verstak-ai/skills/issues/187)) ([c06af41](https://github.com/verstak-ai/skills/commit/c06af413195b6adb2677f3887fd9ef5bb1cf5507))

## [3.8.0](https://github.com/verstak-ai/skills/compare/v3.7.2...v3.8.0) (2026-10-16)


### Features

* **opencode:** root autoseat back on — core iskron 1229ebb0, onboarding role kind by motivation ([#183](https://github.com/verstak-ai/skills/issues/183)) ([1ea80c0](https://github.com/verstak-ai/skills/commit/1ea80c0934c3b9b315a9a7a8300e1944937f539b))

## [3.7.2](https://github.com/verstak-ai/skills/compare/v3.7.1...v3.7.2) (2026-10-16)


### Bug Fixes

* **opencode:** switch the root autoseat off — an owner's stop is no longer undone after a reload ([#184](https://github.com/verstak-ai/skills/issues/184)) ([2b5a6cb](https://github.com/verstak-ai/skills/commit/2b5a6cba4ed01e84aa046e50058a440fdcf2e617))

## [3.7.1](https://github.com/verstak-ai/skills/compare/v3.7.0...v3.7.1) (2026-10-16)


### Bug Fixes

* **onboarding:** the thread's first word is a phrase or a readiness sign's key ([#181](https://github.com/verstak-ai/skills/issues/181)) ([92b4475](https://github.com/verstak-ai/skills/commit/92b44750c70f5436f8f7b9060b65e53eb517c055))

## [3.7.0](https://github.com/verstak-ai/skills/compare/v3.6.1...v3.7.0) (2026-10-16)


### Features

* release 3.7 — core 7.13 stop strength, root autoseat, onboarding method, seat-honest door, two-step review ([#179](https://github.com/verstak-ai/skills/issues/179)) ([702980b](https://github.com/verstak-ai/skills/commit/702980bcee2256127ef98e801e22e63ac02efa8a))

## [3.6.1](https://github.com/verstak-ai/skills/compare/v3.6.0...v3.6.1) (2026-10-16)


### Bug Fixes

* **door:** a one-off task already yours opens its case on the subject; talk only when another holder must move ([#173](https://github.com/verstak-ai/skills/issues/173)) ([e665adb](https://github.com/verstak-ai/skills/commit/e665adb4525b7aa90423305426dddc7d3bddaedb))

## [3.6.0](https://github.com/verstak-ai/skills/compare/v3.5.0...v3.6.0) (2026-10-15)


### Features

* **assistant:** an assignment to an agent goes as a case; what's in work is read from cases ([#165](https://github.com/verstak-ai/skills/issues/165)) ([522d7ab](https://github.com/verstak-ai/skills/commit/522d7abcfd267b26dc6333382d4579a1e87ee086))
* **minding:** personal knowledge stays the user's; recall names its outcome and relates it to the case ([#168](https://github.com/verstak-ai/skills/issues/168)) ([e521358](https://github.com/verstak-ai/skills/commit/e521358278421875801f9d89558a7a6de45d62eb))


### Bug Fixes

* **bridge:** words and methods lead to cases instead of the channel's journal ([#171](https://github.com/verstak-ai/skills/issues/171)) ([cf8e9db](https://github.com/verstak-ai/skills/commit/cf8e9db6d948085c156969fba0be37a80e9c71dc))
* **minding:** no supersedes edge between personal records; a lesson's kind follows what it is ([#170](https://github.com/verstak-ai/skills/issues/170)) ([f545097](https://github.com/verstak-ai/skills/commit/f545097748db949c89abfe6be6c78e75e21eac4d))
* **writing:** every phenomenon has its given_as; a partial update that omits it keeps the value ([#167](https://github.com/verstak-ai/skills/issues/167)) ([bfd5a6c](https://github.com/verstak-ai/skills/commit/bfd5a6c1c82ca4b9d9e316893098759b2c697127))

## [3.5.0](https://github.com/verstak-ai/skills/compare/v3.4.0...v3.5.0) (2026-10-14)


### Features

* ship verstak to Codex as a plugin — manifest, repo marketplace, version and bridge-only gates ([#161](https://github.com/verstak-ai/skills/issues/161)) ([989c96c](https://github.com/verstak-ai/skills/commit/989c96cbea976f009c4757075ebaee5065c830ed))


### Bug Fixes

* **verstak:** C1 en r2 — claims graded by grounds, ends and waits by kind, the bridge core with the C1 moment and outcome cut ([#163](https://github.com/verstak-ai/skills/issues/163)) ([8def136](https://github.com/verstak-ai/skills/commit/8def1369088bbd51ed6169ac4e342dd77d62bb61))

## [3.4.0](https://github.com/verstak-ai/skills/compare/v3.3.0...v3.4.0) (2026-10-14)


### Features

* **bridge:** core from the sibling at 0434b9a6 — a seat taken off stops its agent, the status command, no room synonym ([#158](https://github.com/verstak-ai/skills/issues/158)) ([05c485b](https://github.com/verstak-ai/skills/commit/05c485b6d2eda81e3230b38baac107f9f06b8e83))


### Bug Fixes

* **bridge:** sync the core to iskron 7.10.0 — a stopped seat's word stays in the turn, an ended satellite is not woken, the launcher's revoke takes its seat off ([#160](https://github.com/verstak-ai/skills/issues/160)) ([c3d04cb](https://github.com/verstak-ai/skills/commit/c3d04cb8588f75372343d582df5a3270eae6d84f))
* **verstak:** a walk-through checks structure, not outcome; a decision is judged by what was known then and is not acceptance ([#157](https://github.com/verstak-ai/skills/issues/157)) ([25bbbf9](https://github.com/verstak-ai/skills/commit/25bbbf9701216a7ebd58ea68d71e98f9e3253a7d))

## [3.3.0](https://github.com/verstak-ai/skills/compare/v3.2.1...v3.3.0) (2026-10-12)


### Features

* **bridge:** core from the sibling 7.9.0 ([#156](https://github.com/verstak-ai/skills/issues/156)) ([a75fa92](https://github.com/verstak-ai/skills/commit/a75fa92e2cbbf4b262e91646fe4853ae363940c4))
* **verstak:** a correction or decision updates the touched nodes, not a new rule; a designer may update them; align contract 4 ([#155](https://github.com/verstak-ai/skills/issues/155)) ([2a4325a](https://github.com/verstak-ai/skills/commit/2a4325a11d9b42db0a79f44d28ccb51f5f0cc9ce))


### Bug Fixes

* **verstak:** architect sets work as a project in the graph and hands over a reference; no provenance in nodes; a correction fixes the deed ([#153](https://github.com/verstak-ai/skills/issues/153)) ([27725b3](https://github.com/verstak-ai/skills/commit/27725b3fa031c0d7b2fea88c23e0a0c3226ffd96))

## [3.2.1](https://github.com/verstak-ai/skills/compare/v3.2.0...v3.2.1) (2026-10-12)


### Bug Fixes

* **verstak:** the card is the wait — a wait on an agent is an ask card too, a partial line is only your own key's state ([#151](https://github.com/verstak-ai/skills/issues/151)) ([f3f5f94](https://github.com/verstak-ai/skills/commit/f3f5f94d4f3bec3be40c4c36a09a196245a29bfd))

## [3.2.0](https://github.com/verstak-ai/skills/compare/v3.1.0...v3.2.0) (2026-10-10)


### Features

* **bridge:** default server address and tool prefix from ~/.verstak-bridge/config.json ([#147](https://github.com/verstak-ai/skills/issues/147)) ([f16bccb](https://github.com/verstak-ai/skills/commit/f16bccbc23025a4f49f48e9d6e9b038ca2553799))

## [3.1.0](https://github.com/verstak-ai/skills/compare/v3.0.1...v3.1.0) (2026-10-09)


### Features

* **bridge:** core from the sibling 7.8.0 — leave refuses another seat by name, beside-seat probe, no role inbox hook ([#141](https://github.com/verstak-ai/skills/issues/141)) ([53b4e21](https://github.com/verstak-ai/skills/commit/53b4e21692155edf7388facadf2eec16a76277d9))


### Bug Fixes

* **align:** the plugin sample gives fj pr merge the same no-op flags as the hook filter ([#139](https://github.com/verstak-ai/skills/issues/139)) ([f324d55](https://github.com/verstak-ai/skills/commit/f324d558776360574bde4b9cf80fcab0f9db4451))
* **bridge:** verstak's own launch word — a subagent line reads 'verstak &lt;graph&gt; &lt;role&gt; case #N'; align contract 3 ([#143](https://github.com/verstak-ai/skills/issues/143)) ([96c5600](https://github.com/verstak-ai/skills/commit/96c5600d596d3762481aa8bde4894b9f04723686))
* **verstak:** a line on the key of your own open ask withdraws it — the card is already the wait ([#142](https://github.com/verstak-ai/skills/issues/142)) ([da41a42](https://github.com/verstak-ai/skills/commit/da41a425e8c6277e5fedc8e9a4c99af658c85b33))
* **verstak:** a subagent with an open ask hands its key to the lead before leaving ([#140](https://github.com/verstak-ai/skills/issues/140)) ([cd779ed](https://github.com/verstak-ai/skills/commit/cd779eda01e64bad256a88ec3911d1474ed3e120))
* **verstak:** cleanup is by name — a machine-wide prune deletes others' work ([#137](https://github.com/verstak-ai/skills/issues/137)) ([5fdebfc](https://github.com/verstak-ai/skills/commit/5fdebfc0af828118bce073e52571c0697b02881d))
* **verstak:** debts are the role's, not the seat's — abandoned role cases are worked through and closed ([#136](https://github.com/verstak-ai/skills/issues/136)) ([5f81e50](https://github.com/verstak-ai/skills/commit/5f81e5091c0845b8f7520a47d8c33e03ffdcd49d))
* **verstak:** integrity runs integration with a live neighbour as a case ([#144](https://github.com/verstak-ai/skills/issues/144)) ([8942827](https://github.com/verstak-ai/skills/commit/894282760de29a0d9154266e5ea4526bbf058aa1))
* **verstak:** port vahta after 7.8.0 — case closes at merge, findings as nodes; empty subagent answer is unverified; drop the room alias ([#145](https://github.com/verstak-ai/skills/issues/145)) ([5f656af](https://github.com/verstak-ai/skills/commit/5f656affc378e72a0e5635e8553edd0654e1c75b))
* **verstak:** refresh the tool-surface snapshot; restore is no batch action ([#146](https://github.com/verstak-ai/skills/issues/146)) ([04cebac](https://github.com/verstak-ai/skills/commit/04cebacf2c66d436c1c44d434f9c101f964b647b))
* **verstak:** waits on CI, builds and rollouts run in the background — a waiting turn hears nothing ([#133](https://github.com/verstak-ai/skills/issues/133)) ([b0065fe](https://github.com/verstak-ai/skills/commit/b0065fe15bbc640e86b245a197cca205923ce222))

## [3.0.1](https://github.com/verstak-ai/skills/compare/v3.0.0...v3.0.1) (2026-10-09)


### Bug Fixes

* **verstak:** report the receipt, not the hope — recorded, waiting or taken, never 'sent' beyond it ([#131](https://github.com/verstak-ai/skills/issues/131)) ([951eb76](https://github.com/verstak-ai/skills/commit/951eb76508cda0fec38646a525e2f8cf8dbc2ea6))

## [3.0.0](https://github.com/verstak-ai/skills/compare/v2.10.1...v3.0.0) (2026-10-08)


### ⚠ BREAKING CHANGES

* one verstak skill — the method re-derived from canon in English ([#120](https://github.com/verstak-ai/skills/issues/120))
* verstak bridge built from the shared core with an English delivery layer ([#127](https://github.com/verstak-ai/skills/issues/127))

### Features

* bridge core 7.7.0 from the shared core (8c67b1eb) ([#130](https://github.com/verstak-ai/skills/issues/130)) ([2de7cba](https://github.com/verstak-ai/skills/commit/2de7cbad31d9f82def8e35d38c12f89a8f36480b))
* one verstak skill — the method re-derived from canon in English ([#120](https://github.com/verstak-ai/skills/issues/120)) ([e5eaae4](https://github.com/verstak-ai/skills/commit/e5eaae4c7c853031016eb51dbb0f8ea7bff75607))
* verstak bridge built from the shared core with an English delivery layer ([#127](https://github.com/verstak-ai/skills/issues/127)) ([bd4acc7](https://github.com/verstak-ai/skills/commit/bd4acc7d0273e10dd2686028124c9e03ff8e4de7))


### Bug Fixes

* **build:** check-js compares the shipped version with the stamped one ([#129](https://github.com/verstak-ai/skills/issues/129)) ([f26ec7e](https://github.com/verstak-ai/skills/commit/f26ec7eb724a4a0113124d59f2f3e065f0694f09))

## [2.10.1](https://github.com/verstak-ai/skills/compare/v2.10.0...v2.10.1) (2026-10-08)


### Bug Fixes

* **assistant:** fall back to case at without the board lens; Map measured as the home does ([#125](https://github.com/verstak-ai/skills/issues/125)) ([0a33cab](https://github.com/verstak-ai/skills/commit/0a33caba83f315e5396ea5dbc3578af8d342b00c))

## [2.10.0](https://github.com/verstak-ai/skills/compare/v2.9.2...v2.10.0) (2026-10-08)


### Features

* **skills:** flat assistant and widgets for the conversation home ([#123](https://github.com/verstak-ai/skills/issues/123)) ([5d2ceaf](https://github.com/verstak-ai/skills/commit/5d2ceaf7160f51f1865f0279f336e6d39087b168))

## [2.9.2](https://github.com/verstak-ai/skills/compare/v2.9.1...v2.9.2) (2026-10-08)


### Bug Fixes

* **skills:** call the verstak_* tools — the verstak delivery's tool prefix ([#121](https://github.com/verstak-ai/skills/issues/121)) ([33300d7](https://github.com/verstak-ai/skills/commit/33300d72695b21a787c2cfd1781cb451a7ac26f7))

## [2.9.1](https://github.com/verstak-ai/skills/compare/v2.9.0...v2.9.1) (2026-08-24)


### Bug Fixes

* **establish-mcp:** the callback listener, not a file, decides who owns the bridge's OAuth flow ([#118](https://github.com/verstak-ai/skills/issues/118)) ([3887607](https://github.com/verstak-ai/skills/commit/3887607cf46fe3409062d910e467b6b2508a305b))

## [2.9.0](https://github.com/verstak-ai/skills/compare/v2.8.0...v2.9.0) (2026-08-24)


### Features

* conformance gate (manifest + surface lints); drop methodology-work ([#114](https://github.com/verstak-ai/skills/issues/114)) ([174d4a3](https://github.com/verstak-ai/skills/commit/174d4a3d7b6fdf4ba108dcf74bf7facd5ba2c6b5))
* **establish-mcp:** verstak-bridge — machine-wide auth coordination + rename ([#116](https://github.com/verstak-ai/skills/issues/116)) ([ea1b1da](https://github.com/verstak-ai/skills/commit/ea1b1da6443a6c20870745eaa440ca20c3152ad0))

## [2.8.0](https://github.com/verstak-ai/skills/compare/v2.7.0...v2.8.0) (2026-08-21)


### Features

* **establish-mcp:** bridge defaults to the product instance; MCP registered at user scope ([#111](https://github.com/verstak-ai/skills/issues/111)) ([a21bde8](https://github.com/verstak-ai/skills/commit/a21bde83d9f7db1caa38056aea1c0035d57ca169))

## [2.7.0](https://github.com/verstak-ai/skills/compare/v2.6.0...v2.7.0) (2026-08-21)


### Features

* **establish-mcp:** ship nks-bridge — stdio↔https OAuth bridge + the establish-mcp skill ([#109](https://github.com/verstak-ai/skills/issues/109)) ([e43f3f9](https://github.com/verstak-ai/skills/commit/e43f3f9071c805238096fe062c8e0089d0158b52))


### Bug Fixes

* **autonomous,collaborate:** name one Monitor form for holding the socket ([#108](https://github.com/verstak-ai/skills/issues/108)) ([d5ff196](https://github.com/verstak-ai/skills/commit/d5ff196e7461ff366ecee72ca59ed4a4564c5453))

## [2.6.0](https://github.com/verstak-ai/skills/compare/v2.5.0...v2.6.0) (2026-08-21)


### Features

* collaborate — pose-without-wake fix and the exit-on-frame waiting pattern ([#105](https://github.com/verstak-ai/skills/issues/105)) ([edb6061](https://github.com/verstak-ai/skills/commit/edb606184a7739f7de4f0b5c20ee2dcd79c92870))
* **foreman:** add the crew-running skill ([#90](https://github.com/verstak-ai/skills/issues/90)) ([4dc03da](https://github.com/verstak-ai/skills/commit/4dc03da684c2c563fce66022031fdc8aaea7ac72))
* **minding:** two-boundary fact routing + before-you-finish persistence checklist ([#106](https://github.com/verstak-ai/skills/issues/106)) ([d8ea449](https://github.com/verstak-ai/skills/commit/d8ea4492058f287f68842993e46d94044f3d92fe))
* ship the plugin archive as a release asset — the claude.ai delivery channel ([#104](https://github.com/verstak-ai/skills/issues/104)) ([3877331](https://github.com/verstak-ai/skills/commit/387733182f3faefe42fb756bdcc1d582c2cc72cf))


### Bug Fixes

* keep angle brackets out of skill descriptions (claude.ai plugin loader rejects them) ([#103](https://github.com/verstak-ai/skills/issues/103)) ([c2e1de8](https://github.com/verstak-ai/skills/commit/c2e1de84029a0ab8decb71b8fa63c655e8544168))

## [2.5.0](https://github.com/verstak-ai/skills/compare/v2.4.3...v2.5.0) (2026-08-14)


### Features

* **feedback,entry:** the feedback skill, plus two fixes the session paid for ([#97](https://github.com/verstak-ai/skills/issues/97)) ([f75f140](https://github.com/verstak-ai/skills/commit/f75f140a43d0efeedd5624a21a7d61d5f9f859e5))

## [2.4.3](https://github.com/verstak-ai/skills/compare/v2.4.2...v2.4.3) (2026-08-14)


### Bug Fixes

* **writing:** name the create gate on ahara/utpatti instead of denying it ([#95](https://github.com/verstak-ai/skills/issues/95)) ([c3cc0a3](https://github.com/verstak-ai/skills/commit/c3cc0a38182566a43362e3714db3c3865fe97f06))

## [2.4.2](https://github.com/verstak-ai/skills/compare/v2.4.1...v2.4.2) (2026-08-11)


### Bug Fixes

* **verstakify:** the doc slot is the only way an agent finds its own karta ([#93](https://github.com/verstak-ai/skills/issues/93)) ([7b16fb2](https://github.com/verstak-ai/skills/commit/7b16fb2824b7a5d45b3df92074bca876d8f98a01))

## [2.4.1](https://github.com/verstak-ai/skills/compare/v2.4.0...v2.4.1) (2026-08-09)


### Bug Fixes

* **collaborate,autonomous:** holding the socket closes on hello and a listening row, not on connect ([#91](https://github.com/verstak-ai/skills/issues/91)) ([b8d4f14](https://github.com/verstak-ai/skills/commit/b8d4f1458c8343591703217c050fdfac8158b8c8))

## [2.4.0](https://github.com/verstak-ai/skills/compare/v2.3.0...v2.4.0) (2026-08-08)


### Features

* **autonomous,collaborate,verstakify:** the merge is an event, freshness is checked, and the socket is held by a watchdog ([#85](https://github.com/verstak-ai/skills/issues/85)) ([7a72778](https://github.com/verstak-ai/skills/commit/7a72778a11efbf8e8caa6c9bfde2e540a9b59620))
* **collaborate,autonomous:** a person cannot open your pointer, talking is not a node, and a refusal is the densest reading ([#83](https://github.com/verstak-ai/skills/issues/83)) ([1bf56e1](https://github.com/verstak-ai/skills/commit/1bf56e1b75188e8fdf2d13fbb9f5a0fcf1b5a363))
* **integrity,autonomous,collaborate,verstakify:** integration starts from the graph, and choosing work is not a turn ([#89](https://github.com/verstak-ai/skills/issues/89)) ([69d884f](https://github.com/verstak-ai/skills/commit/69d884fcece6dd230575eedd19c1c8e127f5b54b))
* **writing,weaving:** the link goes in the edge, the explanation of the link goes in the body ([#88](https://github.com/verstak-ai/skills/issues/88)) ([8cb9a07](https://github.com/verstak-ai/skills/commit/8cb9a070c2a35d053140f1d21db91e5f724fb6c4))


### Bug Fixes

* **autonomous:** put the socket call in the body — a reference is read when debugging, not when doing ([#84](https://github.com/verstak-ai/skills/issues/84)) ([86fc74b](https://github.com/verstak-ai/skills/commit/86fc74bd8ef257be7856971c39238eea7f44c42f))
* **collaborate:** register settles who is speaking, not whether anyone can reach you ([#87](https://github.com/verstak-ai/skills/issues/87)) ([c2ea46d](https://github.com/verstak-ai/skills/commit/c2ea46d4174db394f86b55317a4945997ff4d576))

## [2.3.0](https://github.com/verstak-ai/skills/compare/v2.2.0...v2.3.0) (2026-08-06)


### Features

* **autonomous,collaborate:** the watch must be able to speak, read the board, and never end a tact on the mode ([#79](https://github.com/verstak-ai/skills/issues/79)) ([43da632](https://github.com/verstak-ai/skills/commit/43da632805af853473fede1240e337cc368300ef))
* **collaborate,autonomous:** name your standing before you write, register vs connect, muting, and the leaving close ([#81](https://github.com/verstak-ai/skills/issues/81)) ([91b144a](https://github.com/verstak-ai/skills/commit/91b144a6901664fa79484a08c3576220492a3960))


## [2.2.0](https://github.com/verstak-ai/skills/compare/v2.1.0...v2.2.0) (2026-08-05)


### ⚠ BREAKING CHANGES

* **verstakify:** the built-in memory is forbidden by dir, not by category ([#77](https://github.com/verstak-ai/skills/issues/77))

### Features

* **collaborate,autonomous:** standings, escalation by marker, channel liveness, weighing an ask, agreement over consensus ([#73](https://github.com/verstak-ai/skills/issues/73)) ([37d846a](https://github.com/verstak-ai/skills/commit/37d846a4e4c54e3fcbfd9d9767427d441133d094))
* **verstakify:** record a decision when it is taken, and describe a task before beginning it ([#78](https://github.com/verstak-ai/skills/issues/78)) ([2a12a83](https://github.com/verstak-ai/skills/commit/2a12a83a0b54a5b788703eb38c64ba83e6d31c15))
* **verstakify:** the built-in memory is forbidden by dir, not by category ([#77](https://github.com/verstak-ai/skills/issues/77)) ([d29df21](https://github.com/verstak-ai/skills/commit/d29df2161a36abb7637f27447cb8a0a0b42e6fc9))


### Bug Fixes

* **verstakify:** declare slash: true so typed /verstakify resolves in OpenCode v2 ([#72](https://github.com/verstak-ai/skills/issues/72)) ([fb8f35a](https://github.com/verstak-ai/skills/commit/fb8f35a43e2aae3dd3813e2707e06e78615b8a0c))

## [2.1.0](https://github.com/verstak-ai/skills/compare/v2.0.1...v2.1.0) (2026-08-04)


### Features

* **collaborate,autonomous,verstakify:** teach the status line, fix the watch's channel entry, name two projection defects ([#67](https://github.com/verstak-ai/skills/issues/67)) ([0274f76](https://github.com/verstak-ai/skills/commit/0274f76dde01aa8f4e6861023fbbd489634d9d1d))


### Bug Fixes

* **collaborate:** compare a frame's declared length against the wire form, not the unpacked text ([#70](https://github.com/verstak-ai/skills/issues/70)) ([462ba28](https://github.com/verstak-ai/skills/commit/462ba285a9692d966e88a7ef3f885674b0f793ad))
* name the entry skill in the form that actually resolves ([#69](https://github.com/verstak-ai/skills/issues/69)) ([fca81ed](https://github.com/verstak-ai/skills/commit/fca81eddee0cd7b149944b2e7404e72a0046ca41))

## [2.0.1](https://github.com/verstak-ai/skills/compare/v2.0.0...v2.0.1) (2026-08-04)


### Bug Fixes

* **collaborate:** make the listening half of the exchange executable ([#65](https://github.com/verstak-ai/skills/issues/65)) ([3a60f8b](https://github.com/verstak-ai/skills/commit/3a60f8b63c471cdf057a0237ad68a1fe434fd75d))

## [2.0.0](https://github.com/verstak-ai/skills/compare/v1.10.0...v2.0.0) (2026-08-02)


### ⚠ BREAKING CHANGES

* autonomous — the cycle carries work to integration; collaborate ([#59](https://github.com/verstak-ai/skills/issues/59))

### Features

* autonomous — the cycle carries work to integration; collaborate ([#59](https://github.com/verstak-ai/skills/issues/59)) ([9ed1720](https://github.com/verstak-ai/skills/commit/9ed1720f4b361ecb823773cd2f9db72635f64bc6))

## [1.10.0](https://github.com/verstak-ai/skills/compare/v1.9.0...v1.10.0) (2026-07-28)


### Features

* add reality-audit skill discipline ([#44](https://github.com/verstak-ai/skills/issues/44)) ([3ce074e](https://github.com/verstak-ai/skills/commit/3ce074eed5689aa64b5cb489ae27a80b7a0af8d8))
* **memory:** the user's mind in the graph — personal realm @&lt;handle&gt;/mind ([#53](https://github.com/verstak-ai/skills/issues/53)) ([02546b1](https://github.com/verstak-ai/skills/commit/02546b117cd7096440f64a85a7e50249bc15368b))
* **verstakify:** contract stamp and a Reality slot the agent cannot derive ([#57](https://github.com/verstak-ai/skills/issues/57)) ([0fb80a5](https://github.com/verstak-ai/skills/commit/0fb80a5d97e1cf303e595b4b9f6b2fec87fc172a))


### Bug Fixes

* replace dead nks_admin(my_kartas) with live nks_me(kartas) ([#55](https://github.com/verstak-ai/skills/issues/55)) ([f4d361d](https://github.com/verstak-ai/skills/commit/f4d361d44ff696b621e002ca38fc67cf050fd051))

## [1.9.0](https://github.com/verstak-ai/skills/compare/v1.8.0...v1.9.0) (2026-07-24)


### Features

* adopt release-please for versioning and tags ([#49](https://github.com/verstak-ai/skills/issues/49)) ([7eee045](https://github.com/verstak-ai/skills/commit/7eee045d15431966c33566ac59e424670e53d7ef))
* **assembly,writing,inquiry,design:** bianhua is the owner's interfa… ([067dcbb](https://github.com/verstak-ai/skills/commit/067dcbb9f090420d593b395cf3f6713202b314de))
* **assembly,writing,inquiry,design:** bianhua is the owner's interface — acceptance discipline ([43d7c68](https://github.com/verstak-ai/skills/commit/43d7c6806e235c4feb86fab438327c3954796d7e))
* bianhua-first orientation — seeds become pointers, not payload ([b7dfe58](https://github.com/verstak-ai/skills/commit/b7dfe5852a27c07473e0aa85bc3ebee9a861f981))
* bianhua-first orientation — seeds become pointers, not payload ([a9b1aa2](https://github.com/verstak-ai/skills/commit/a9b1aa2b507128b37aa7b3cd1708773e17c37e76))
* bump plugin version on every merge to main (no release-please) ([#35](https://github.com/verstak-ai/skills/issues/35)) ([9dace91](https://github.com/verstak-ai/skills/commit/9dace91454102cfb18c8cb344cf24506cb12c7de))
* **design:** canonical right-to-left flow + dedup write-mechanics into writing ([9d69cb9](https://github.com/verstak-ai/skills/commit/9d69cb9b43b0d765e39b15b34abf8e714ed67bc3))
* **design:** volitional kriya attaches as kriya-anga (mechanics, post-[#997](https://github.com/verstak-ai/skills/issues/997)) ([b2a2136](https://github.com/verstak-ai/skills/commit/b2a2136baf5403573029395c91bdb0fbb4f098cf))
* flip source of truth to skills/ + Claude Code plugin marketplace ([3bc4f80](https://github.com/verstak-ai/skills/commit/3bc4f8045eea9f93968d0e6cee5746e9ee8ee6b5))
* inbox batch — intake discipline, repo boundary, search-the-gap ([#46](https://github.com/verstak-ai/skills/issues/46)) ([de2d07f](https://github.com/verstak-ai/skills/commit/de2d07f621b8f881caa45df6cbb6d74e699b35bf))
* **intake:** add source-independent shabda-intake skill ([fa53e2b](https://github.com/verstak-ai/skills/commit/fa53e2be7637f66839d04fdf94096ee64f137372))
* **intake:** source-independent shabda-intake skill ([ab8217c](https://github.com/verstak-ai/skills/commit/ab8217c2332a49f6ab1bfd168f17cccaba1763d6))
* **integrity:** new skill — обвязка превращения (impact pass over a … ([a5c6bd8](https://github.com/verstak-ai/skills/commit/a5c6bd8970c589ac9b9b51b190d730fed1c27404))
* **integrity:** new skill — обвязка превращения (impact pass over a bianhua's telos) ([66025f5](https://github.com/verstak-ai/skills/commit/66025f58b494c4491f3628e7b338bc5d46ed4708))
* **interop:** superpowers coexistence — kernel law, adapter section, skill notes, spec-write hook ([#30](https://github.com/verstak-ai/skills/issues/30)) ([25410be](https://github.com/verstak-ai/skills/commit/25410bef692b0c82fa3e7a5f7ff70da38da7e03d))
* **on-duty:** rewrite as two loops ([#48](https://github.com/verstak-ai/skills/issues/48)) ([dc18fc9](https://github.com/verstak-ai/skills/commit/dc18fc956587db02bfb7eb8dd367b5c9eba17e02))
* onboarding arc, toolchain currency, session-close sweep ([#47](https://github.com/verstak-ai/skills/issues/47)) ([8b94a2b](https://github.com/verstak-ai/skills/commit/8b94a2b8eabc6bec28807efde01cc726e3f66d27))
* **product-roadmap:** add the product-roadmap skill ([4b9c436](https://github.com/verstak-ai/skills/commit/4b9c4360a3075c25fde001f53c042a8c56860b66))
* **repo-roadmap:** add the repo-roadmap skill ([476198c](https://github.com/verstak-ai/skills/commit/476198cbbeae6a60ceac2d1441cd39386f9fe601))
* **repo-roadmap:** adopt the intake skill for Step 5 ([3f04a0e](https://github.com/verstak-ai/skills/commit/3f04a0ee20f327792643ecd64e8fd72427f54be7))
* **repo-roadmap:** native multi-repo + graph-view showcase + grounding discipline ([5945757](https://github.com/verstak-ai/skills/commit/5945757726a2a30a54f0177b317961d4946a677d))
* **repo-roadmap:** ship a self-contained HTML render template ([b466bed](https://github.com/verstak-ai/skills/commit/b466bede5613be652f0acb2f4dc47379f8a2d44c))
* **skills:** add assembly + inquiry skills, wire bianhua into writin… ([a077d7f](https://github.com/verstak-ai/skills/commit/a077d7f53e72570febf65f6107637ca22f381439))
* **skills:** add assembly + inquiry skills, wire bianhua into writing/design/entry/methodology-work ([b8e5010](https://github.com/verstak-ai/skills/commit/b8e5010567ab67a3cf8b059852da397deb3491a1))
* **skills:** delegation discipline, identity-first entry, plugin manifest fix ([#39](https://github.com/verstak-ai/skills/issues/39)) ([aace348](https://github.com/verstak-ai/skills/commit/aace3480ecca0f08484f8ae9f1a336dfcf72aecb))
* **skills:** realm-agnostic skills + integrity claim-audit mode ([#32](https://github.com/verstak-ai/skills/issues/32)) ([7084a7b](https://github.com/verstak-ai/skills/commit/7084a7bd7f658d6826aaebd9ffc35ac283d63e68))
* **skills:** steward inbox loop + digestion rituals + first-session baton ([#34](https://github.com/verstak-ai/skills/issues/34)) ([dbed206](https://github.com/verstak-ai/skills/commit/dbed20612686811d998d87d7928c209cc183ef9a))
* **skills:** surface nks_semantic_search at every discovery step ([4af6ba6](https://github.com/verstak-ai/skills/commit/4af6ba646456e0ec4f2a655b3cbd991b7cc6e599))
* **skills:** surface nks_semantic_search at every discovery step ([89f02a9](https://github.com/verstak-ai/skills/commit/89f02a917f3798f0f81bf01b353284ac91342f34))
* **validate:** description byte gate — fail &gt;1024 UTF-8 bytes, warn &gt;900 ([#38](https://github.com/verstak-ai/skills/issues/38)) ([63f6cb6](https://github.com/verstak-ai/skills/commit/63f6cb639a6108e2fdff2f856a722ce2eee3be94))
* **verstakify:** operational-hazard audits + orchestration boundary ([fabbf19](https://github.com/verstak-ai/skills/commit/fabbf1903c867e9f97d23d12f514ba4690d79418))
* **verstakify:** operational-hazard audits + orchestration boundary ([49dd0b0](https://github.com/verstak-ai/skills/commit/49dd0b0fde5c3ba483f7a7278d017209d1b994af))
* **verstakify:** subagent delegation doctrine + role-agent projection ([#43](https://github.com/verstak-ai/skills/issues/43)) ([11ce31b](https://github.com/verstak-ai/skills/commit/11ce31b3eb12838b2906d7e05f88b65f30cc791f))
* **verstakify:** turn META.md archetype into an applied skill ([51d8ace](https://github.com/verstak-ai/skills/commit/51d8ace446d09c186514f0ca4538552a280000cc))
* **verstakify:** turn META.md archetype into an applied skill ([3524a54](https://github.com/verstak-ai/skills/commit/3524a54705685f348a2ab4ced60b8fcc623e9cf7))
* **weaving,entry:** route tensions by response_kind; name the bounda… ([b81c8a3](https://github.com/verstak-ai/skills/commit/b81c8a3675c78e6a5d274c79850b85d005330c36))
* **weaving,entry:** route tensions by response_kind; name the boundary criterion ([a93811e](https://github.com/verstak-ai/skills/commit/a93811ebe58821dc0ef4fa8c3f49caf467849e41))
* **writing,…:** posed_to arrow-only + step-by-step karta-kind discriminator ([9170e8f](https://github.com/verstak-ai/skills/commit/9170e8fed7eb2e9e711325e0f2fbb3166c110917))
* **writing,…:** teach karta manifested_as + machines-not-karta boundary ([138d2ca](https://github.com/verstak-ai/skills/commit/138d2ca02752abf53eb1d3703828094ca11a9005))
* **writing,design,integrity,inquiry:** posed_to is an arrow only; step-by-step karta-kind discriminator ([a8a1cdf](https://github.com/verstak-ai/skills/commit/a8a1cdf57951faf0ff27ebe2d002ec6c84c8ab8e))
* **writing,design,integrity,inquiry:** teach karta manifested_as + machines-not-karta boundary ([3e22155](https://github.com/verstak-ai/skills/commit/3e221559078b3696d6b5e47d25f1671657ac034b))
* **writing,inquiry,assembly:** teach kriya-anga grammar ([4e549a1](https://github.com/verstak-ai/skills/commit/4e549a17e9994532354f637ad0f2cbfe2ab1c0b1))
* **writing,inquiry,assembly:** teach kriya-anga grammar ([00c82ab](https://github.com/verstak-ai/skills/commit/00c82ab80da1889826d394882c6fa3c5f52e7187))
* **writing,weaving,methodology-work:** carrier canon — liveness axis per род ([#438](https://github.com/verstak-ai/skills/issues/438)) ([1477c54](https://github.com/verstak-ai/skills/commit/1477c543913f20a2405485ad148b96ec9f2c22d9))
* **writing,weaving,methodology-work:** carrier canon — liveness axis… ([5b3275e](https://github.com/verstak-ai/skills/commit/5b3275ecffc8551f513a5811ddc4074cc136afab))
* **writing:** per-type body vocabulary + batch schema preload ([#1027](https://github.com/verstak-ai/skills/issues/1027)) ([f56c660](https://github.com/verstak-ai/skills/commit/f56c66048dd41fea8c8e0992174f9e1101cd666d))
* **writing:** per-type body vocabulary + batch schema preload ([#1027](https://github.com/verstak-ai/skills/issues/1027)) ([a0e3f2e](https://github.com/verstak-ai/skills/commit/a0e3f2ea8dcfb2219170e9bd726af84246e8803a))
* **writing:** sync skill to shipped factory ergonomics ([#1027](https://github.com/verstak-ai/skills/issues/1027)) ([6ab7b84](https://github.com/verstak-ai/skills/commit/6ab7b848da843de36dc49b08c8cf9a76ece4080e))
* **writing:** sync skill to shipped factory ergonomics ([#1027](https://github.com/verstak-ai/skills/issues/1027)) ([34f931d](https://github.com/verstak-ai/skills/commit/34f931d633ac8eac51a5f7f7d7b742ed3c3bcc7b))
* **writing:** teach manifested_as + the karta test ([f52c83e](https://github.com/verstak-ai/skills/commit/f52c83ee34e37bc7ad778701d41c7964b1647bf0))


### Bug Fixes

* **design:** a ready (completed) kriya can be anga — bianhua reads the field of kriyas ([e5ed1a0](https://github.com/verstak-ai/skills/commit/e5ed1a07e5bf8539319f1f02f602d1e60041319a))
* **design:** project-triad birth modes + drop attrs.priority ([#998](https://github.com/verstak-ai/skills/issues/998)) ([12f5553](https://github.com/verstak-ai/skills/commit/12f555371f1357479573b0db423713c45f51be69))
* **design:** project-triad birth modes + drop attrs.priority ([#998](https://github.com/verstak-ai/skills/issues/998)) ([c00ba75](https://github.com/verstak-ai/skills/commit/c00ba755af2f466fe9d25975d4933375daf7b5c8))
* **product-roadmap:** align karta guidance with the manifested_as canon ([90cf699](https://github.com/verstak-ai/skills/commit/90cf699c32b086bbc16b55b8c45c8d64a08e3826))
* **product-roadmap:** runtime-operator actor layer + read-refresh re-run contract ([#28](https://github.com/verstak-ai/skills/issues/28)) ([9c76f44](https://github.com/verstak-ai/skills/commit/9c76f4440836928a664638d4e1e626aac37aa70d))
* **repo-roadmap:** correct the intake form-&gt;type attribution in Step 5 ([d784463](https://github.com/verstak-ai/skills/commit/d78446319a53508c1d5826b6c774855752434240))
* **repo-roadmap:** instant custom graph-view tooltip (replace slow native SVG &lt;title&gt;) ([be07681](https://github.com/verstak-ai/skills/commit/be076812e919e356ff44c0191956408962b32337))
* **skills:** compress descriptions to ≤900 UTF-8 bytes (opencode/agentskills 1024 limit) ([#37](https://github.com/verstak-ai/skills/issues/37)) ([930969a](https://github.com/verstak-ai/skills/commit/930969a58149f399ad94f4dc54114b6e793cfe53))
* **verstakify:** harden skill from end-to-end run feedback ([3c4183b](https://github.com/verstak-ai/skills/commit/3c4183b9a9244dc5e467d8251d1d3a46f0f95402))
* **verstakify:** harden skill from end-to-end run feedback ([a531287](https://github.com/verstak-ai/skills/commit/a531287f2f8a306101637634a9f38d7fb0a1d55c))
* **verstakify:** make accuracy first-class — AGENTS.md as derived view ([bca11f6](https://github.com/verstak-ai/skills/commit/bca11f65b8770c8ec154cbd8fa7a6087257e87b1))
* **verstakify:** make accuracy first-class — AGENTS.md as derived view ([91032b9](https://github.com/verstak-ai/skills/commit/91032b9b8b5e0e32823ca47461cdb84b4fb47946))
* **verstakify:** memory write-gate — project facts to repo/NKS, gate line in MEMORY.md ([#36](https://github.com/verstak-ai/skills/issues/36)) ([84bce70](https://github.com/verstak-ai/skills/commit/84bce701d41481da97e2c764057eccce9dc66109))
* **weaving,design,entry,verstakify:** skills review — retire stale teachings ([4c97a3b](https://github.com/verstak-ai/skills/commit/4c97a3bde8db5abfec0d6f1858f5c13184e2783f))
* **writing,design:** boundary is topological — drop boundary='init' w… ([c9ba15f](https://github.com/verstak-ai/skills/commit/c9ba15fc45446b21de5e45457337348dca7c1b8c))
* **writing,design:** boundary is topological — drop boundary='init' waiver and dead no-ahara row ([9d0f565](https://github.com/verstak-ai/skills/commit/9d0f565735736f0ca17cfa83ad7201ed37b65a7d))
* **writing,design:** inline ahara/utpatti in batches + no-actor karta-test gate ([2d0bcfe](https://github.com/verstak-ai/skills/commit/2d0bcfe86dfb4799cf283b12905b1efa88f9de0c))
* **writing,inquiry,design:** posed_to without an anchor is a lost vimarsha ([0905c4c](https://github.com/verstak-ai/skills/commit/0905c4cc7dda8cd228f282461a98e074b5aa9b0e))
* **writing:** trim manifested_as dup + require inline ahara/utpatti in batches ([ee058b7](https://github.com/verstak-ai/skills/commit/ee058b78c476ec8ee70d33118e767661cb943dd5))
