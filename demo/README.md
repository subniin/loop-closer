# Loop Closer demo script (brake caliper supplier)

## Seed (about 10 minutes)
1. Install the app, open **Apps › Loop Closer**.
2. Click **Load example FMEA** (same data as `caliper-pfmea.csv`), open it, **Approve Rev A**.
3. Optional DFMEA: import `caliper-dfmea.csv` (title “Caliper assembly”), approve Rev A.
4. Create a company-managed project (e.g. *Quality CAPA*, key QC). Add the validator **Loop Closer FMEA review gate** to the closing transition (see `INSTALL.md`).
5. Create issues (same scenario as `INSTALL.md`):
   - QC-1 “NCR: bore oversize, lot 2611” (evidence only, never blocks).
   - QC-2 “Customer complaint: caliper brake drag, piston bore oversize” — description mentions tool wear on the Op30 boring spindle. This is the CAPA.
6. On QC-1 open the Loop Closer panel, set **Issue kind** to **NCR**, **Find rows to link** › link *Op30 Bore › Bore oversize › Tool wear* (best match).
7. On QC-2: 8D summary kind **CAPA**, origin **customer**, tick **Escaped**, D4 root cause, D5–6 actions › Save. Link the same row › banner turns red “FMEA review pending”.

## Story (≤ 5 min video)
1. **Problem (20 s):** CAPAs close, FMEAs stay wrong. Worksheet shows Tool wear O3 / visual check D3.
2. **Gate (30 s):** try to close QC-2 › Jira blocks: “FMEA review pending…”.
3. **Agent (60 s):** Rovo › *Loop Closer* › “Review QC-2 against our FMEAs and draft a revision.” It finds the row, checks evidence, drafts O/D + detection control; says an engineer must approve.
   No Rovo? Panel › **Suggest revision** gives the rule-based draft (O 3→5, D 3→5 with cited evidence).
4. **Approve (40 s):** panel shows proposal; engineer edits O to 6 › **Approve revision** › Rev B, control plan re-derived, banner green.
5. **Close (10 s):** QC-2 now closes.
6. **Risk vs reality (40 s):** dashboard › flags where linked evidence contradicts ratings; open row.
7. **Diff (30 s):** Revisions › Rev A → Rev B shows rating and control-plan changes with source issue.
8. **Search (optional):** Rovo search “tool wear risk” finds the FMEA row (needs Teamwork Graph connector connected).
