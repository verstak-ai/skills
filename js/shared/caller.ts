// Who called this file (#14570, @nks/nks-dev). The command in PATH is the person's; it says so by a
// variable, and that word is for this process alone: it is taken out of the environment at once,
// or a daemon and every harness raised from here would pass it on to the stdio bridges.
import { envName } from "../delivery/product.ts";

export const PERSON_MARK = envName("CLI");

export const called = { byPerson: process.env[PERSON_MARK] === "1" };
delete process.env[PERSON_MARK];

/** For a child that answers in this process's stead. */
export const callerEnv = (): Record<string, string> =>
  called.byPerson ? { [PERSON_MARK]: "1" } : {};
