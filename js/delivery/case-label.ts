/** A case address, keeping the graph in the same form as history call arguments. */
export function caseRealm(label: string, realm?: string | null): string {
  return realm ? `${label} (realm=${JSON.stringify(realm)})` : label;
}
