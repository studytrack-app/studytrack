# StudyTrack Ver.4 database deployment

The migration creates a dedicated private schema and a single authenticated RPC. It does not modify existing tables, accounts, or their policies. Do not merge the frontend into main until the migration is applied and authorization tests succeed.

1. Inspect public.study_records (user_id UUID, date DATE, minutes numeric-compatible), the original RLS policies, and existing functions/schema in the connected Supabase project. Use the existing free project; do not create paid branches.
2. Apply migrations/20270101_studytrack_v4.sql as database owner through the existing project's migration mechanism. The SQL is transactional and intentionally fails if the schema already exists; do not rerun blindly.
3. In a disposable test environment or a rollback-only transaction with test identities (not real user data), run the checks below. Confirm the RPC action signature and that anon cannot execute it. No production user credentials should be collected.
4. Verify two test accounts plus an unrelated third account, then merge the existing PR and verify Pages deployment.
5. Keep current RLS policies on the old study records table. Do not broaden access to raw study records. Only sums are exposed to accepted friends with opt-in. Group total uses opt-in members only. The client intentionally shows a preparation message when the RPC is missing.

## Authorization acceptance tests

- All six private tables have RLS enabled and no direct client grants; anon cannot call the public function. Authenticated calls with no profile return empty state and no other user's data.
- A and B save aliases with sharing 'none'; A generates a one-time code; B redeems. A sees incoming request, B pending; C sees neither. B cannot approve the request. After A accepts, B and A see aliases, but neither sees minutes unless the record owner enables friends sharing.
- A enables friends sharing; B sees A's period aggregate, C does not. No email, raw study rows, subjects, notes, goals, or mock records are returned. A switches back to none; refresh hides the total.
- Reuse/expiry/self-redemption fails. A/B may remove the relationship; then both lose access. Fixed cheer allows once per day, only after acceptance; no free-text chat.
- A creates a group and invites B. B must await A approval. C cannot manage A's group or members. B may leave, A may remove B or dissolve the group. Group goal only includes opt-in group-shared totals; change privacy settings and verify updates. Groups have no public discovery.
- Existing study, mock, goal and local features continue working. Verify a failed RPC does not stop login or normal record management.

Local verification was a Node VM mock of the frontend and existing features, not a real PostgreSQL execution. The migration needs actual schema compatibility and permission tests before production publication.
