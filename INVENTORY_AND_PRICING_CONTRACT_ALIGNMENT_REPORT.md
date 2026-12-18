# Inventory and pricing contract alignment

## Trusted contract

Stock is a safe non-negative integer. Each variable purchase requires its authoritative variation ID. Exact attribute matching and checkout cents are evaluated against that row. An explicit simple product cannot be sold as a variation. Legacy arrays identify variable products when the type field is absent, and malformed or conflicting inventory fails closed. The aggregate is the sum of validated nested quantities, including zero stock. Each write also derives the catalog regular and sale price from the same cheapest stocked and valid offer. Effective price is a positive sale below regular, otherwise regular. Equal effective offers are resolved by ascending variation ID. A fully unavailable variable product uses a zero/zero catalog pair and displays no offer. The product-level pair is never an order price for a variable product.

The same TypeScript projection is used by the trusted order code and compiled into the isolated dashboard callable stage. Customer display derives available offers from the nested rows so legacy cached prices and stock cannot distort range or availability.

## Sale movement contract

The established `Products/{productId}/InventoryMovements/{movementId}` path gains type `sale`, with signed delta, previous and resulting quantity, product, store and variation IDs, and a server timestamp. The trusted source is `placeOrder`. Add only `parentOrderId` and `subOrderId` references. Sale rows contain no customer UID, name, address or payment details. The movement ID is a hash of the trusted parent order, product and variation identities with a sale prefix. Repeated lines for one inventory identity are coalesced into one movement. Replaying an order returns its recorded result before any inventory reads or writes. Up to 100 input lines imply at most 303 transaction writes including 100 product updates, 100 movements, 100 split orders, the two parent copies and the request record.

## Search compatibility

The customer already matches text and price locally. **PARTIAL.** Price bands use the same minimum available effective price shown on cards. Fully unavailable variable products have no price-band match. Ascending and descending catalog sorts use effective price with unavailable products last. Brand and category filters reuse the existing query paths. A global price filter reads 50-document cursor pages and stops at the requested result limit. If 500 candidates are examined and a one-document probe confirms further candidates, the search asks for a category or brand instead of returning incomplete matches. The global price limit does not change text-only search.

For exact global sorting and filtering at scale, approve a single indexed effective-offer projection with an explicit no-offer representation, a legacy coverage plan, and cursor and tie-break behavior. Exact substring matching across multiple fields would still need its own compatible index strategy. No new indexed field was introduced.

## Legacy reconciliation dry run

Using an isolated export, parse the existing canonical or supported legacy variation arrays without writing. Report rows with missing or duplicate IDs, malformed attribute maps, fractional or negative quantities, overflow or conflicting product types. Exclude and review those documents. For every valid variable record, calculate the expected aggregate and offer pair from the same trusted projection, compare canonical and present alias fields, and record the previous values and document revision. Flag zero or stale catalog prices and carts whose selected row is missing or unavailable. Require validation against production rules and order behavior before any authorized write. Apply a future approved repair with revision checks, preserved before-images and a rollback review of intervening orders. This phase makes no batch repair or production data access.

## PASS — Actual isolated records

The transaction fixture began with the legacy `stock: 0`, `price: 0`, `salePrice: 0` top-level values and nested stock of 10, 5, 8, and 0. Buying two of Black/M changed its quantity to 8 and atomically stored aggregate 21 with the 100 / 90 pair. The buyer paid 90 per item. The sale record carries delta −2 and quantity 10 → 8. After all combinations were exhausted, the parent record held the zero/zero non-offer. [Actual before and after documents](phase_13_1_evidence/order-inventory.json)

The real dashboard published a separate variable product with stock 11 and the 32.00 / 27.50 pair. Flutter read the two available effects as 27.50 and 31.00 before selection and matched its exact cart variation identity. A price edit, Stock In and Stock Out preserved the existing variation IDs. After an actual sale exhausted Black/M, the document held stock 3 and the matching 31.00 / 0 pair. The alternative zero-stock combinations contributed no displayed offer. [Browser document and Storage evidence](phase_13_1_evidence/documents.json) · [Customer model and widget evidence](phase_13_1_evidence/customer-contract.txt)

## PARTIAL — Legacy and security boundaries

Trusted mutations correct stale aggregates and prices as they update valid isolated records. Invalid stock and conflicting explicit product types fail closed during checkout, and adjustments reject malformed nested rows before starting a write. Production record counts and rollout behavior are unknown until a separately authorized dry run. The existing direct administrator Firestore privilege can still bypass trusted product-document validation. The movement subcollection remains private under the existing rules and its trusted sale entries contain no customer identity.
