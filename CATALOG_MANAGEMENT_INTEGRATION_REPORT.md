# Catalog management integration

All evidence comes from `demo-lipsak-97e24`. Chrome submitted the forms through the compiled Jaspr app and the dashboard callable. The verification harness captured the resulting Firestore documents, including the relationship records and the final membership state. The cross-client test read the live emulator after those writes, using the unchanged customer model factories and matching repository query predicates.

## Stores — PASS

An administrator created `Stores/web-store-16e4f9fb`, set its city, deactivated it, verified it and reactivated it. The administrator granted ownership through the dashboard. Owner A entered that exact store scope and changed the phone to `5554321`. The next edit after revocation was denied. An administrator also exercised grant and revoke on the form. The captured membership ended inactive.

The customer probe queried `Stores.isActive == true` and parsed the matching record with the customer StoreModel. It checked the matching document ID, active and verified booleans, GeoPoint, Timestamp, logo URL, edited phone and protected aggregate field types.

**Compatibility limits.** The model has no verified store description field. Deactivation removes a store from the active-store query. Public products and global product listing queries can still expose its products independently of that store filter. No cascade was added.

## Categories — PASS

An administrator created `Categories/web-root-16e4f9fb` with an empty parentId and `Categories/web-child-16e4f9fb` with the root as parent. Chrome showed a validation error when the root was assigned to its own child. Renaming the root then succeeded. The customer probe queried both root and child paths using `parentId`, parsed them with CategoryModel and checked the existing `ProductCategory/dress` relationship against the product document. IDs and product references stayed intact. Hard deletion is unavailable.

## Brands — PASS

An administrator created `Brands/web-brand-16e4f9fb`, linked it to the child, then edited the name and featured flag and added a link to the root. The captured brand used `Id`, `Name`, `Image` and `IsFeatured` with the lowercase featured alias used by the customer's featured query. Each `BrandCategory` record used `brandId` and `categoryId` and resolved to the new brand. The probe parsed both joins with BrandCategoryModel and checked BrandModel serialization. Duplicate edges and missing categories were denied by the callable. Existing edges are preserved. Association removal is outside the verified slice.

[Firestore documents](phase_12_3_evidence/documents.json) · [Cross-client results](phase_12_3_evidence/customer-contract.txt) · [Browser log](phase_12_3_evidence/browser.json) · [Detailed contracts](CATALOG_MANAGEMENT_CONTRACT.md)
