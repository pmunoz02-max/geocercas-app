# FIX-02G.4B independent adversarial audit

Run `python supabase/verification/operations_reconciliation_fix02g4b/run-adversarial.py` from the checkout.

The runner does not import or execute the 4A suite. It uses independent fixtures, the original writers for accepted-input oracles, literal C/W/E/D/P witnesses, PostgreSQL permission/catalog checks and synthetic fault injection. It creates one isolated Docker PostgreSQL container with no network, ports, host mounts or remote credentials and removes only that container.

Expected current result: 70 probes, 55 pass, 15 fail, grouped into 9 findings. Exit code 1 deliberately preserves the failing safety/correctness contracts. No skip/expected-failure rewrite is used. Full observations are in adversarial-results.json; the report is docs/changes/2026-12-21-fix02g4b-preview-audit.md.

The audited migration and 4A artifacts are read-only inputs, checked by SHA-256 before/after. Local SQL fault injection and test-only synchronization locks affect only invented rows and helper consumers in the disposable database, never the implementation, hosted Supabase or real IndexedDB.

The report distinguishes normal accepted inputs from privileged ledger/audit corruption and future rollback dependencies. It does not claim real Storage uploads, runtime-token authentication, HTTP exposure, Production readiness or remote testing.
