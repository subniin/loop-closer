---
name: loop-closer-fmea
description: Use the Loop Closer MCP tools to map a Jira CAPA, NCR or complaint to FMEA risk rows and draft an evidence-based revision for an engineer to approve.
---

# Loop Closer FMEA skill

For third-party agents (Claude, Cursor, others) connected to the Atlassian MCP server with the Loop Closer app installed (`rovo:mcp` module `loop-closer-mcp`).

## Tools

| Tool | Use |
|---|---|
| `list-open-reviews` | Jira issues whose FMEA review is pending (closure blocked) |
| `find-candidate-rows` | Rank FMEA rows (failure mode and cause) against an issue key |
| `get-risk-evidence` | Linked evidence, allowed O/D range and signals for one row |
| `draft-proposal` | Save a DRAFT revision; changes nothing until a human approves |
| `explain-signal` | Why a row is flagged (`O_UNDERRATED`, `D_OVERRATED`, `CP_MISSING`, `STALE_AFTER_CAPA`, `AP_HIGH_NO_ACTION`) |

## Workflow

1. `find-candidate-rows` with the issue key. Pick the rows the evidence is really about; say why in one sentence each.
2. `get-risk-evidence` for each chosen row (`fmeaId`, `riskLineageId` from step 1) BEFORE proposing ratings.
3. `draft-proposal` with `issueKey`, `fmeaId` and `changesJson`, a JSON array of:
   - `{"kind":"rate","riskLineageId","o","d","rationale"}`
   - `{"kind":"addControl","riskLineageId","control":"prevention|detection","text","rationale"}`
   - `{"kind":"addCause","fmLineageId","text","o","d","prevention","detection","rationale"}`
4. Tell the user the draft waits for approval in the Loop Closer panel on the issue.

## Rules

- O and D must be inside `allowedRange` from `get-risk-evidence`; evidence only raises ratings. Out-of-range drafts are rejected.
- Every rationale cites evidence (issue keys, counts, escapes).
- Never claim a revision is approved. Only an engineer approves, in Jira.
