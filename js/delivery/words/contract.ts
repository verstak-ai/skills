// The unsupported-cover warning (CONTRACT_WORDS; graph @nks/nks-dev, node #9786): said once at an
// explicit entry over a cover below CONTRACT_SUPPORT.minimum; the old hooks stay, the stamp is not
// bumped; the binding is .verstak.yaml and the old hooks come off by align on the person's word.
import type { Lang } from "../lang.ts";

export interface ContractWords {
  unsupported: (n: number, target: number) => string;
}

export const CONTRACT_WORDS: Readonly<Record<Lang, ContractWords>> = {
  en: {
    unsupported: (n: number): string =>
      `Contract ${n} is no longer supported; old hooks have not been removed. The folder's binding is .verstak.yaml now; ask for verstak align to take the old hooks off once the delivery's rituals are verified`,
  },
};
