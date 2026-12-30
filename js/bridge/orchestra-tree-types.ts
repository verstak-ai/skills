// Own detached trees belong to an exact invite and durable creation intent (#7517).
export interface TreeIdentity {
  gitDir: string;
  pathDev: number;
  pathIno: number;
  gitDev: number;
  gitIno: number;
  commonDev: number;
  commonIno: number;
}
/** A tree's operation as it was ever named: by this build, or by a random uuid before it (#15408).
 * It proves nothing alone — the folder must be exactly this operation's. */
export const OPERATION =
  /^(?:op_[A-Za-z0-9_-]{22}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
export interface RunTree {
  temporary?: { dev: string; ino: string; birth: string };
  operation: string;
  source: string;
  path: string;
  commonDir: string;
  baseOID: string;
  realm: string;
  room: string;
  invite: number;
  state: "creating" | "ready" | "ambiguity" | "retained" | "removing" | "removed";
  identity?: TreeIdentity;
  incarnation?: string;
  exit?: string;
  why?: string;
  /** When a kept tree was last looked at again (#11189). */
  checked?: string;
}
