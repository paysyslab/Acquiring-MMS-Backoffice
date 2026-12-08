# Scheme-based merchant onboarding: provisional schemas

**Status: provisional.** The uploaded `acquiring-mms` frontend archive does not contain the backend `merchantAttributes` responses. That means the real per-product step counts, field lists and document rules **cannot be established from the frontend alone**. The configurations below are local stand-ins. They are built from fields this portal already captured plus the conditional fields the frontend source references. They do **not** claim parity with the bank's system. No external bank API is called: the "fetch" reads a local table.

Code: `shared/mms/onboarding.ts` (pipeline and configurations) and `shared/mms/AttributeFields.tsx` (field rendering).

## What follows the source exactly

| Source behaviour | Implementation |
|---|---|
| Five scheme labels | `RAAST-QR`, `Mastercard`, `VISA`, `PayPak`, `UPI` — multi-select |
| `getProductCodeFromAcquirers` | only RAAST-QR → `RAAST-QR`; cards only → `POS`; RAAST-QR + card(s) → `all`; empty → `POS` |
| Initial fetch | Uses the `RAAST-QR` attributes before anything is selected; selecting a scheme is still mandatory |
| `useAcquirerChange` | Changing the selection re-resolves the product code and "fetches" `merchantAttributes(productCode, aggregator)` |
| `processApiFields` | Reads the label from `displayName` or `displayField`; select options come from `registrationData[].fillerName`; `attachment` fields are split out |
| `useFieldFiltering` | Shows only `isDisplay` fields whose `attributePrefix` (`parentField-expectedValue`) holds, groups them by `stepNo`, sorts by `displayOrder`, and drops a step that holds only dependents of a parent on an earlier step |
| `useStepNavigation` | Moves through the sorted steps that apply and resets to the first step if the current one disappears |
| `autoSettled` | Controls `autoSettlementTime` and `occurence`; `intervalMinutes` shows only when `occurence = Interval` |
| `mdrType` | `mdrValue` shows for Percentage or Flat; `mdrProfile` shows for MDR Profile |
| Legal entity → documents | Document attachments carry an `attributePrefix` on `legalEntity` |

## Step 1 — matched to the source Add Merchant screen

Two columns, row by row:

| Left | Right |
|---|---|
| Parent Merchant (Browse Parent Merchants, optional) | Scheme * (multi-select) |
| Merchant Name * | Doing Business As * |
| Nature Of Business * | Merchant Type * — Utility, E-commerce, Biller, Proximity |
| Is NTN? * (Yes/No, default No) | CNIC * (13 digits, 00000-0000000-0) |
| Merchant CNIC/NTN Expiry Date * | Contact Number * (11 digits, starts 03) |
| Email Address (validated only if entered) | Name of Authorized Signatory / Proprietor * |
| Limit Type * (Micro, Small, Registered; "Select Limit Type") | NTN Number * — only when Is NTN? = Yes |

**Still unverified against the source:**
- **NTN = Yes:** the screenshot does not show what NTN = Yes reveals. I kept the portal's existing NTN Number field, placed after Limit Type so the source row order is unchanged.
- **Placeholders:** only "Select Limit Type" is confirmed. The other placeholders repeat the field label.
- **Nature Of Business options:** still the portal's list.
- **Merchant Type changes:** Merchant Type no longer drives any rule. The SECP Registration No. and the SECP certificate follow Legal Entity = Private or Public Limited, and the Checker's company-only profile details do too.
- **Fields moved off step 1:** Existing BAHL Customer and CIF are portal extensions that are not on the source screen; they moved to Account Information. The separate NTN Expiry field was replaced by the combined CNIC/NTN expiry date; stored NTN Expiry values are kept, not deleted.
- **Legacy Merchant Type values:** Individual, SME, Corporate and Government are stored and shown unchanged, marked "legacy value". They are never remapped. A Maker editing such a record must choose a current type before resubmitting.

## Nature Of Business: SIC catalogue

- **Edition:** US Standard Industrial Classification, 1987, four-digit industries. No other SIC edition is specified anywhere in the existing source configuration, so this is the provisional reference.
- **Source:** the OSHA SIC Manual (https://www.osha.gov/data/sic-manual). All 83 major-group pages were read and every listed four-digit industry was transcribed verbatim into `shared/mms/sicCatalogue.ts`. No codes were added or invented.
- **Count:** 1,005 four-digit codes across all 83 major groups, with no duplicates. Codes are stored as strings, so leading zeros survive (`0111 Wheat`). The figure usually quoted for SIC 1987 is about 1,004 industries; that difference has not been reconciled against the printed manual.
- **Source page quirks:**
  - The 7948 entry shows its code twice ("7948 7948 Racing, Including Track Operation"); the code was taken once.
  - The heading for industry group 944 is missing on its page, but industry 9441 is listed and included.
  - Some descriptions are truncated on the source pages (for example 1796, 3569, 3699, 7349, 4925 "… Production and/or"). They are kept as published.
- **Field:** Nature Of Business is a mandatory single selection from a searchable list. Search works by code (prefix matches first) or by words in the description, and each option shows as "code – description".
- **Stored values:** `sicCode` and `sicDescription` are saved on the request and the merchant record, through Add, Update, Returned and Checker review. View Merchants shows them in a column, a filter, the CSV export and the detail view.
- **SIC vs MCC:** SIC is separate from MCC, and neither MCC nor Merchant Type was changed.
- **Legacy records:** a record's existing business description (such as "Restaurant") is shown as "(no SIC code)" and never remapped. To resubmit, the Maker must choose an SIC code. The old description is then kept once as `legacyNature`.
- **Not changed:**
  - App Merchants' own edit form still uses its earlier business list.
  - Bulk upload files and the transaction-review MCC lookup still read the old `nature` text.
  - Whether BAHL's backend expects SIC 1987, another SIC edition, or a local catalogue is unverified.

## Provisional configurations

| Product code | Steps |
|---|---|
| `RAAST-QR` (3) — RAAST-QR only | Merchant Information › Account Information › Business Information (steps 2–3 from the source KYC screens) |
| `POS` (7) — any one or more of Mastercard, VISA, PayPak, UPI | Slip Settings › Merchant Information › Business Information › KYC Information › Payee Information › Settlement › Additional Features (fields from the source KYC screens) |
| `all` (9) — RAAST-QR plus any card scheme(s) | the 7 card steps › RAAST-QR Merchant & Account › RAAST-QR Business |

None of the configurations has a document stage. Step names for the card steps are descriptive labels; the screens do not show them.

### RAAST-QR steps 2 and 3 (from the source screens)

| Step | Left | Right |
|---|---|---|
| 2 | Payee’s Name / Merchant Cheque Beneficiary * | Payee Branch Code * |
| 2 | Iban Account Or Wallet Number * | Is Virtual IBAN ? * (disabled, No) |
| 2 | Account Title (read-only, filled by simulated title fetch) | |
| 3 | Expected Monthly Revenue * | City * |
| 3 | Settlement Type * (default Instant) | Mdr Type * |
| 3 | Mdr Value * | Business Address * |
| 3 | Alias Type * (default TILL_CODE) | Legal Entity (optional) |
| 3 | Status * | |

**Assumptions, not from the screens:**
- **Settlement Type:** options after Instant (T+1, T+2, Weekly).
- **Alias Type:** options after TILL_CODE (Mobile Number, CNIC, Email, IBAN).
- **Mdr Type:** options (Percentage, Flat).
- **Mdr Value:** limits of 0–5% or PKR 0–10,000.
- **City:** the portal's existing city list.
- **Wallet number format:** 11 digits starting 03.
- **Account title:** the title "fetch" is local. A known demo IBAN returns that merchant's name; any other valid account returns the payee name in upper case. No API is called.
- **Mdr Value visibility:** it is always shown, as on the screen, rather than depending on Mdr Type.

**Mixed (`all`, 9 steps): provisional ordering.**
- **No source ordering:** the source does not give a combined field sequence.
- **Shared fields once:** every field both configurations share (Scheme, Merchant Name, Doing Business As, CNIC, Expiry, Contact, Email, Signatory, Is NTN?/NTN, Nature Of Business, Payee, Branch Code, Iban/Wallet, Business Address, City, Legal Entity, Status) appears once, on the card steps.
- **Step 8:** Merchant Type, Limit Type, Is Virtual IBAN ?, Account Title.
- **Step 9:** Expected Monthly Revenue, Settlement Type, Mdr Type, Mdr Value, Alias Type.
- **Field order:** both steps keep the standalone RAAST-QR order.

**Card dropdown assumptions, not from the screens:**
- **Option lists:** Gender, Premises Status, Region (North/Central/South), Payee Payment Mode (IBFT/Funds Transfer/Cheque), and the Yes/No lists of the non-defaulted Yes/No fields.
- **Payment Methods list:** Chip & PIN, Contactless, Magnetic Stripe, Manual Key Entry, Pre-Authorization, Refund.
- **Bank Name:** a provisional list. It was taken from the Wikipedia "List of banks in Pakistan" because no source bank master exists and the SBP list pages could not be read. It is not SBP-verified and omits microfinance banks.
- **Number fields:** TId Req as a number.
- **Validation ranges:** percentages 0–100, latitude ±90 and longitude ±180.

**Auto settlement:** the schedule (time, occurrence, interval) follows the source `autoSettled` logic. It is declared as a separate backend step, which the filtering rule folds into step 6, so it appears there only when enabled.

## Data rules

- **Preserving values:** a change of scheme keeps every value the new configuration still uses. Values it no longer uses are cleared: scheme attributes, Raast alias, documents that no longer apply, and dependents whose condition stopped holding. The Maker confirms before anything is cleared.
- **Validation:** only fields that apply are validated. Steps can only be revisited backwards, and Submit re-validates every applicable step.
- **Persistence:** `schemes`, `productCode` and scheme `attrs` are stored on the request and carried through Add, Update, Returned and Checker approval to the merchant record.
- **Legacy records:** `QR` → RAAST-QR. `POS` and `MPOS` → card acceptance with **no brand assigned**, flagged "card brands not recorded". `Soundbox` → QR acceptance flagged as unrecorded. A Maker who edits such a record must pick the brand(s) or explicitly remove card acceptance. Stored records are migrated when read and never rewritten. Approving an untouched legacy request keeps its original scheme string.

## To replace with real data

Swap `MERCHANT_ATTRIBUTES` and `fetchMerchantAttributes` for the backend response per `productCode` and aggregator. The rest of the pipeline consumes that shape unchanged.
