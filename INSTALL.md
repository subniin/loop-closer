# Loop Closer – install notes

## Install
- Development build: `forge deploy -e development` then `forge install --demo-site -p jira -e development`.
- Demo site: https://one-atlas-zwcg.atlassian.net

## FMEA review gate (workflow validator)
- Module `jira:workflowValidator` (Preview). Works in **company-managed** projects only.
- Add it to the workflow transition that closes a CAPA (e.g. "Done"): Project settings › Workflows › edit › transition › Validators › "Loop Closer FMEA review gate".
- Rule: the transition is blocked only when issue property `loopcloser.review` exists and its `status` is not `done`. Issues the app never touched are unaffected.
- New workflow editor: select the closing transition › Rules › “Validate details” (세부 정보 확인) › + › Marketplace rules › “Loop Closer FMEA review gate” › Add › Update workflow. No configuration needed.
- Verified end to end 2026-12-09 on project QC (Approved → Done): property `pending` → HTTP 400 with the gate message; `done` → 204.
- Verified 2026-12-09 with `POST /rest/api/3/expression/evaluate` on the demo site: property absent → true, `{"status":"pending"}` → false, `{"status":"done"}` → true.

## Known limitation (by design, spec §6.4)
- The gate reads the issue property `loopcloser.review`. A user with Edit Issue permission can change issue properties through the REST API and so bypass the gate. Loop Closer keeps the authoritative record (revisions with source issue, approver, time) in its own storage, so a bypass is visible in the FMEA revision history. A function-based validator that reads Forge SQL would close this gap.

## JQL
- `loopCloserStatus = pending` lists CAPAs waiting for FMEA review (entity property index `loopcloser-review-index`). Verified: returns QC-1 after linking.

## Gate scope
- Only issues whose Loop Closer 8D kind is **CAPA** get the review gate. NCRs and complaints linked as evidence never block closing.

## Rovo search (Teamwork Graph connector)
- Admin: admin.atlassian.com › Connectors › All connectors › **Add connector** › search “Loop Closer FMEA” › name it › **Connect** (accepts Atlassian's connector data terms).
- Then Loop Closer › Settings › **Re-index approved FMEAs** (later approvals index automatically).
- Indexed rows are visible to every site user (connector does not replicate permissions). If Settings › Permissions › read lists groups, Loop Closer does not index.
- Verified 2026-12-10: default Rovo chat found “FMEA risk: Op30 Bore › Bore oversize › Tool wear” with the current Rev C ratings (O7, D8).
