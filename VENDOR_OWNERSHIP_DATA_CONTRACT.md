# Store ownership contract for Phase 12.2

## Decision before implementation

The proposed path is compatible with the reviewed customer checkout at 4c6ea77. The customer UserModel holds profile information only. The public Stores and Products documents describe the storefront. Neither editable profile values, vendorId, public metadata, email, URL, feature flags nor a coincidental UID/store ID match establish management rights. Existing rules recognize the exact trusted role=admin claim. There was no owner join, authorized employee role or customer requirement to read such a join. No catalog or customer migration is required.

This contract is for the isolated read-only operator slice. It does not authorize production provisioning, publishing, private order views, staff delegation, uploads or inventory writes.

## Private record

Use exactly `StoreMemberships/{uid}/Stores/{storeId}` in the default Firestore database. Both identifiers must be single valid document IDs. The parent is a namespace, with no required parent document. Each pair has one record. Multiple pairs under a UID represent independent grants.

- `role` is the required string `owner`. Other values are invalid.
- `isActive` is a required boolean. Only literal true grants access.
- `createdAt` is a required Firestore Timestamp set by the trusted server on first assignment and preserved through deactivation and reactivation.

No extra fields, client timestamps, aliases, implicit grants or duplicated owner lists are accepted. Missing, malformed, inactive or dangling relationships confer no authority. A store reference must resolve to a real Stores document. Storefront visibility is separate from ownership. No additional store activation policy is inferred.

## Authority and lifecycle

The trusted backend alone reads and writes membership documents. The customer's existing default deny covers the entire path, including collection queries and direct administrator client writes. The operator gets a projection of authorized store IDs and names, never raw membership records. Public reads of the existing customer catalog remain public.

The isolated administrator operation verifies the caller's Auth token, account status and current trusted admin claim. It takes an explicit grant or revoke command, target UID and store ID, never an arbitrary role. It rejects self-assignment. A grant requires a non-disabled Firebase Auth user with an existing Users document and an existing store. A transaction reads the referenced records and writes this exact relationship. Repeated grants are idempotent. Revocation marks the existing relationship inactive and can proceed even if a target was disabled or removed. Re-grant requires the same validation as first grant. Only the isolated fixture bootstrap establishes test admin claims, outside the web app.

Every protected read verifies current identity and authorization. An owner must supply one authorized store for lists and previews. The service independently compares a product's stored storeId with the authorized scope. An administrator can explicitly request platform scope. A missing or invalid owner selection never expands. Losing a grant denies subsequent protected reads even with the same token. The UI also rechecks on session restoration and periodically while open. A response already delivered cannot be recalled.

## Compatibility limits

There is no client-access rules change, new customer dependency, public signup, privileged browser credential or customer checkout change. Auth and Firestore do not share an atomic transaction. Account validity is checked at the service boundary and again on subsequent requests. Production identity bootstrap, audit retention, ownership disputes and transfers, policies for deleted or reused identifiers, and write-specific permissions require separate approval. Do not reuse deleted identifiers without first clearing stale grants.
