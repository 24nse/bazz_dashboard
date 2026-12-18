# Catalog management contract

Phase 12.3 uses the Phase 12.2 callable and private StoreMemberships grants. Management writes target only the isolated demo project. Each command resolves Firebase Auth and current admin claims. An owner store edit requires a live profile and an active grant for the exact store, read inside the transaction. The customer rules, public read contracts and customer code are authoritative.

## Stores

`Stores/{storeId}` uses the document ID. Creation also writes the matching `id`. Administrators set `isActive` and `isVerified` as booleans. The customer defaults are active and unverified. New documents get server-owned numeric `rating: 0`, integer `reviewsCount: 0` and a Firestore Timestamp `createdAt`. Both administrators and assigned owners may update `name`, `phone`, `city`, `address`, `logo`, `coverImage` and location. The profile strings and paired numeric coordinates map to the customer GeoPoint field `geoPoint`. Old scalar coordinate fields are preserved and remain readable. Store names are required. Description has no verified customer field. Ownership and aggregate fields cannot be patched. Administrators reuse the existing grant and revoke operation.

The customer store list queries `Stores.isActive == true`. Store-specific product queries also filter product activity and store ID. Other customer product queries can still see products associated with a deactivated store. The dashboard status controls do not cascade to Products.

## Categories and brands

Categories are global. Administrators can write `name`, `image`, `parentId` and `isFeatured`. Creates set the matching `id`. The root parent value is the empty string. Every nonempty parent must exist, and the ancestor chain is validated in the same transaction. Legacy `ParentId` and the other upper-case aliases remain readable. Updates synchronize an existing alias for any edited field. No category activation field exists.

Brands are global. The customer serializer writes `Id`, `Name`, `Image` and optional `IsFeatured` and `ProductsCount`. The edit projection uses the same precedence as the reader. An edited name or image updates a legacy lowercase alias if present. An edited featured flag writes `IsFeatured` and reflects it in the lowercase `isFeatured` field because the customer featured query filters that field. `ProductsCount` and any old lowercase aggregate are preserved. Administrators can add a `BrandCategory` edge using canonical lowercase `brandId` and `categoryId`, matching the relationship serializer. The add validates the target category and reads existing relations in both brand ID spellings. The transaction rejects duplicates and preserves existing relationships. No relationship removal or bulk repair is included.

`ProductCategory` documents use `productId` and `categoryId`; existing uppercase aliases remain readable. Products can reference a category directly and a brand via an embedded reference. No entity deletion action is provided, since both forms of product reference and relationship rows must remain valid. Owners read shared categories and brands without mutation rights.

## Write and refresh behavior

Immutable document IDs make a repeated create a conflict. Edits require the exact Firestore update time as an opaque revision, with all writes and relevant reference reads inside one transaction. The browser disables duplicate submission while a save is in flight, and a stale revision requires a reload. Existing unused fields are preserved. Images accept empty values or HTTPS references, with an exception for the dashboard's explicit local fixture origin. This phase does not manage Storage objects. Production Web registration, access to deployed rules and upload policy require separate approval.
