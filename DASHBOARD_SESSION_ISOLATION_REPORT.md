# Session and store isolation

## Invalidation design

The outer Riverpod [session controller](lib/services/operator_session.dart) owns one Firebase token subscription, a generation counter and a one-shot revalidation timer. Identity changes, logout, store changes and newer validations supersede earlier asynchronous resolutions. The SDK bridge also checks that the user object is still current when a callable response arrives.

The management [ProviderScope](lib/app.dart) is keyed by the authorized operator projection. An unresolved, denied or signed-out session has no management scope. A new authorized scope gets a new repository, product notifier, store list, query and count selectors. Explicit Riverpod dependencies keep the scoped providers out of the parent container. Preview fields belong to the mounted product component. A late completion cannot reattach its old subtree. The [repository](lib/features/inventory/data/repositories/inventory_repository.dart) binds the selected scope to both list and single-document requests. A denial triggers a fresh session check.

Search is restored on an ordinary authorized list refresh. Store changes replace the store query and remove old search and preview parameters before revalidation. Scoped links preserve selection. Logout resets the current location to the application base and clears Firebase tab persistence. Browser Back and Forward still revisit history entries. Every restored page must pass authorization again. History entries are not credentials, and the app does not erase browser history.

## Observed behavior

- The test held a real owner A product response after the callable returned, signed out, authenticated owner B, then released A's response. B retained its own identity and rows with empty search.
- A multi-store owner selected store 01, searched and held its result, selected store 02, then released the previous response. Store 02 retained the dress only, with its own counts and no prior filter.
- A store 02 product ID under store 01 was refused. The preview did not mount an editable product form. The backend separately denied a multi-store owner using a valid product under the wrong selected store.
- Removing the only membership while an owner was logged in evicted the open dashboard. The same old token was independently denied by the callable following revocation. A revoked Auth session returned to login. Refresh after logout remained signed out.

## Timing and limits

The backend checks fresh membership on each operation. Open tabs revalidate 10 seconds after the previous successful resolution, in addition to token changes and denied operations. Browser timer throttling and network delay can postpone removal of already rendered information. This is not an immediate push guarantee. Public storefront data remains public. No private order, analytics or upload subscriptions were introduced.

[Chrome log](phase_12_2_evidence/browser.json) · [Security cases](phase_12_2_evidence/security.json) · [Browser scenarios](scripts/verify_browser.js)
