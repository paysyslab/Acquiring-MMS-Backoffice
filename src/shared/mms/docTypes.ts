/** A merchant document kept in the browser. Small images keep a preview; everything else keeps metadata only. */
export type MerchantDoc = { id: string; type: string; name: string; size: number; mime: string; uploadedOn: string; uploadedBy: string; preview?: string }

export const DOC_TYPES = ['CNIC (Front & Back)', 'Account Maintenance Certificate', 'Proof of Business', 'Signed Merchant Agreement', 'NTN Certificate', 'Other Supporting Document']
/** Provisional: which documents block submission is not confirmed against the source system. */
export const REQUIRED_DOCS = ['CNIC (Front & Back)', 'Account Maintenance Certificate']

export function missingDocs(docs: MerchantDoc[] | undefined) {
  return REQUIRED_DOCS.filter((t) => !(docs ?? []).some((d) => d.type === t))
}
