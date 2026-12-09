# iPhone Legacy parity — review candidate

Ported the original Legacy JS/CSS from Android 6.6.3 signed build 142 (APK blob 4a5fbdb652f70086d5e3408a40cdad79c393478a). The iPhone keeps its existing URL, storage keys, native/browser bridges and launcher-specific exclusions. No backend rules or Android build changed.

## Behavior
- Eye Dex → My Eyes: existing Eye migrates in place; one active Eye; others rest.
- New awakening is gated by the newest Eye reaching Elder. Collectible desktop eggs remain unrelated.
- Original summon/awakening animation, journal, mirror, and Passport integration.
- iPhone switch/awakening additionally requires authoritative home status, outgoing portable-memory preparation and (for a switch) confirmation of the target's ownership. Offline/ambiguous ownership fails closed. Pending old iPhone trade journals are left to the prior recovery code; the next load enables Legacy. Existing pre-Legacy exchange habits are reused if that creature returns.
- The service-worker cache and exact changed URLs are updated.

## Evidence
21 isolated assertions against the fetched candidate source passed on 2026-12-09, plus JS parse checks for Legacy, exchange, exchange boot and service worker. Tests used synthetic localStorage and stubbed server responses, not production Firebase.
Assertions: boot order, cache parity, migration and exact LIVE keys, direct-call refusal, away/pending trade/offline/incomplete memory refusal, journal-first awakening, reload and cancel, registration of new hatchling and newest-Elder gate, unconfirmed ownership refusal, verified summon and preserved resting state, old trade journal deferral, committed trade and prior habits.

## Release gates (not yet passed)
1. Exercise actual iPhone app in isolated Chromium/WebKit with synthetic identity, including Eye Dex tabs, touch, awakening and animation, offline cache update, Passport export/import and both original/Legacy trade recovery.
2. Verify real backend rules with isolated emulator/test account: active home vs away, memory completion, target ownership/lock/denial, and subsequent Free Roam/Party transfers. Check recovery after storage failure and interrupted journal.
3. Real iPhone Safari/Home Screen: update without reinstall, verify existing Eye unchanged, My Eyes appears, age gate, cancel awakening; test synthetic Elder before real Eye switching. Verify normal Android/iPhone contact, trade, recall, and Party.
4. Merge/deploy only after acceptance; do not clear Safari website data or remove the existing app. Keep a Passport backup privately. Do not revert to a Legacy-less build after starting a new awakening without a state-aware rollback plan.

No live deployment, production Firebase access, or physical-device testing was performed in this patch session.
