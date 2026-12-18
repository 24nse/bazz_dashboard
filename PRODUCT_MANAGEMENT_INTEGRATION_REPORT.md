# Product management integration

## Isolated publication

**PASS — Simple creation and editing.** The existing Products table and add-product route share the current authorization scope. Owners create and edit inside an assigned store. Administrators can select a target store. The callable requires a real, active store, a valid category and brand, required SKU and title, non-negative prices and integer opening stock. Duplicate submissions cannot create a second record for the same ID. A missing ID value or missing product document does not open an edit form. Existing search and store filtering remain available.

**PASS — Real browser result.** The owner selected a category and brand, supplied the initial stock of 9 and the regular and sale prices of 24.50 and 19.00, selected thumbnail and gallery files, and published. A subsequent edit moved the primary category to `fashion` and replaced the thumbnail with a JPEG. The same product ID, store, gallery object and stock survived the edit. The resulting document and associated edge come from Firestore after Chrome completed those operations. The evidence includes the Storage paths, downloaded content types, byte lengths and SHA-256 hashes.

**PASS — In-memory draft.** The form keeps the product values, Files and preview object URLs in memory. No product or object is created on file selection. The user can cancel a navigation prompt. Refresh discards the draft, failed validation retains the open form, and disposal revokes the local URLs. Scope changes and logout discard local form state and late responses cannot populate the next scope. An explicitly submitted save can already have committed to its original store before the user leaves.

## Contract compatibility

The server writes the customer serializer's canonical product keys, embeds the verified brand's ID, name and image, and sets the creation Timestamp and initial active state. The backend checks the exact update time on edits and never serializes the display model to Firestore. ProductCategory changes occur atomically with the product write. The primary edge follows the canonical category reference. Legacy edge spellings are recognized and independent secondary edges remain attached.

**PASS — Variable and stock protection.** Existing variables accept metadata changes. The transaction preserves attributes, variations, their IDs and prices, the current stock, rating, reviews and store ID. A stock change at the order transaction's existing field invalidated the prior revision in the focused test. The customer order handler itself was outside this phase.

**BLOCKED — Safe unpublishing and deletion.** Public Products reads can expose an inactive product. The dashboard offers no unpublish or hard-delete mutation. Existing media remains eligible for controlled reference checks after replacement. Product transfer, variable creation, variation configuration and inventory adjustment require later approval.

[Exact field and media contract](PRODUCT_PUBLICATION_CONTRACT.md) · [Actual Firestore and Storage data](phase_12_4_evidence/documents.json) · [Customer product and media checks](phase_12_4_evidence/customer-contract.txt)
