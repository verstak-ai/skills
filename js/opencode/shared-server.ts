// The machine's shared OpenCode server (graph @nks/nks-dev, node #14886): `opencode serve
// --service` serves many sessions out of one process, and each inherits the thread the
// environment named where the server was raised — another session's, as likely as not. The plugin
// knows its own process by its command line, as client.ts knows a standalone run's, and names a
// shared server to every bridge it raises (spawnslot.ts).

/** This process is the shared server: its command line says "serve" and "--service". */
export function sharedServer(argv: string[] = process.argv): boolean {
  return argv.includes("serve") && argv.includes("--service");
}
