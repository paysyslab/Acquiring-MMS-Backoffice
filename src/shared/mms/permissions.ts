/**
 * Module entitlements for this portal. Standard modules are on.
 * Source-system features that are not confirmed BAHL entitlements stay off and out of the standard menu;
 * switching one on here only makes its group visible — those features are not built yet.
 */
export const ENTITLEMENTS = {
  aggregator: true,
  limit: true,
  city: true,
  user: true,
  role: true,
  bin: true,
  tax: true,
  dispute: true,
  // Not confirmed as BAHL entitlements — keep separately configurable.
  banker: false,
  approver: false,
  amlAdmin: false,
  recoveryTopUp: false,
}
export type Entitlement = keyof typeof ENTITLEMENTS
export const isEntitled = (p?: Entitlement) => !p || ENTITLEMENTS[p]
