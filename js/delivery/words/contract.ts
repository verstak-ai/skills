// The unsupported-cover warning (CONTRACT_WORDS; graph @nks/nks-dev, node #9786): said once at an
// explicit entry over a cover below CONTRACT_SUPPORT.minimum; the old hooks stay, the stamp is not
// bumped; the binding is .verstak.yaml, and prepare carries the old block over and takes the old
// local hooks off (graph @nks/nks-dev, nodes #12885, #12949).
import type { Lang } from "../lang.ts";
import { COVER } from "../patterns/cover.ts";

export interface ContractWords {
  unsupported: (n: number) => string;
}

export const CONTRACT_WORDS: Readonly<Record<Lang, ContractWords>> = {
  en: {
    unsupported: (n: number): string =>
      `The folder carries an old cover (contract ${n}); old hooks have not been removed. The folder's binding is ${COVER.bindingFile}: \`prepare --ensure\` carries the old block over and takes the old local hooks off`,
  },
};
