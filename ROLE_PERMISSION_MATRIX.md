# Phase 12.2 role and permission matrix

These are dashboard capabilities in the isolated slice. Existing customer app permissions continue under their own rules.

| Operation | Platform administrator | Store owner | Customer, revoked or unassigned | Signed out |
| --- | --- | --- | --- | --- |
| Enter protected UI | Current trusted admin claim | Valid active membership and selected store | Denied | Sign-in only |
| Resolve stores | All existing stores | Assigned existing stores only | Denied | Denied |
| All-store product list | Explicit platform request | Denied | Denied | Denied |
| Selected product list | Existing store | One active grant | Denied | Denied |
| Product by ID | Within chosen platform or store scope | Product store must match the active grant and selection | Denied | Denied |
| Grant or revoke membership | Trusted callable only, no self-assignment | Denied | Denied | Denied |
| Read or write membership documents directly | Denied | Denied | Denied | Denied |
| New-product form | Local preview only | Denied | Denied | Denied |
| Publish, change stock, upload, update orders | No dashboard implementation | Denied | Denied | Denied |
| Parent orders, SubOrders and invoices through management | No endpoint | No endpoint | No endpoint | No endpoint |
| Existing public customer catalog | Public | Public | Public | Public |

## How to interpret the matrix

- The administrator must have both the trusted `role=admin` token and current Auth record claim. A stale positive claim alone is insufficient for the callable.
- An owner role is derived from [protected memberships](VENDOR_OWNERSHIP_DATA_CONTRACT.md). Storefront metadata, editable Users fields, local flags, hidden links and URL scope never grant privileges. A multi-store owner must choose one assigned store. Missing membership means no dashboard access.
- There is no employee role or public vendor enrollment. An authenticated account without dashboard rights retains its normal customer rights.
- Existing customer rules still allow prior administrator catalog operations and appropriate customer/admin order reads. No rule was broadened. This matrix does not remove existing direct SDK privileges or imply that public catalog records are private. Owners can still read their own purchases as customers.
- Storage checks exercised the existing rules with disposable probe objects. No dashboard file writer or order operation was introduced.

See [independent emulator outcomes](phase_12_2_evidence/security.json) and [runtime verification](DASHBOARD_AUTH_BROWSER_VERIFICATION.md).
