# Loop Closer – install notes

## Install
- Development build: `forge deploy -e development` then `forge install --demo-site -p jira -e development`.
- Demo site: https://one-atlas-zwcg.atlassian.net

## FMEA review gate (workflow validator)
- Module `jira:workflowValidator` (Preview). Works in **company-managed** projects only.
- Add it to the workflow transition that closes a CAPA (e.g. "Done"): Project settings › Workflows › edit › transition › Validators › "Loop Closer FMEA review gate".
- Rule: the transition is blocked only when issue property `loopcloser.review` exists and its `status` is not `done`. Issues the app never touched are unaffected.
- Verified 2026-12-09 with `POST /rest/api/3/expression/evaluate` on the demo site: property absent → true, `{"status":"pending"}` → false, `{"status":"done"}` → true.

## JQL
- `loopCloserStatus = pending` lists CAPAs waiting for FMEA review (entity property index `loopcloser-review-index`).
