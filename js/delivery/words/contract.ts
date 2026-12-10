// The unsupported-cover warning (CONTRACT_WORDS; graph @nks/nks-dev, node #9786): said once at an
// explicit entry over a cover below CONTRACT_SUPPORT.minimum; the old hooks stay, the stamp is not
// bumped; the binding is .verstak.yaml and the old hooks come off by align on the person's word.
import type { Lang } from "../lang.ts";
import { COVER } from "../patterns/cover.ts";

export interface ContractWords {
  unsupported: (n: number) => string;
}

export const CONTRACT_WORDS: Readonly<Record<Lang, ContractWords>> = {
  en: {
    unsupported: (n: number): string =>
      `The folder carries an old cover (contract ${n}); old hooks have not been removed. The folder's binding is ${COVER.bindingFile}: \`prepare --ensure\` and the bridge carry the old block over themselves; verstak align only at the person's word`,
  },
};
