# Loop Closer

Close the loop between corrective actions and risk analysis in Jira.

Automotive suppliers (IATF 16949) are expected to update the PFMEA and control plan when a CAPA finds a real defect cause. In practice the CAPA closes and the FMEA keeps its old ratings. Loop Closer keeps PFMEA/DFMEA worksheets and control plans inside Jira, links CAPAs, NCRs and customer complaints to FMEA rows, drafts evidence-based revisions, and blocks CAPA closure until an engineer approves the revision (or records why no change is needed).

## What it does

- **FMEA worksheets in Jira.** PFMEA and DFMEA in the AIAG-VDA structure (structure, function, failure chain, S/O/D, Action Priority). Import from CSV or load the example.
- **Control plan derived from the PFMEA.** Re-derived on every approved revision; your edits to sample size, frequency and reaction plan are kept.
- **Revisions with diffs.** Approved revisions are immutable. Compare any two revisions, including control plan changes and the Jira issue that caused them.
- **CAPA panel on every Jira issue.** 8D summary, link the issue to FMEA rows, get a suggested revision, approve it.
- **Closure gate.** A workflow validator blocks closing a CAPA while its FMEA review is pending. JQL: `loopCloserStatus = pending`.
- **Risk vs reality.** Rule-based checks flag ratings that contradict linked evidence: occurrence underrated, detection overrated after an escape, control plan missing, FMEA stale after a CAPA, high AP without an action.
- **Rovo agent and MCP tools.** The *Loop Closer* agent maps a CAPA to FMEA rows, reads the evidence, and drafts a revision. The same five actions are exposed as MCP tools. The model only proposes; rules set the allowed rating range and an engineer approves.
- **Teamwork Graph.** Approved FMEA rows are indexed so Rovo search can find them (optional connector).

Works without Rovo: the panel's **Suggest revision** button uses the same service with rule-based mapping.

## Forge modules

| Module | Use |
|---|---|
| `jira:globalPage` | FMEA list, worksheet, control plan, revisions, risk vs reality, settings (Custom UI) |
| `jira:issuePanel` | CAPA panel (Custom UI) |
| `jira:workflowValidator` | FMEA review gate (Jira expression on an issue property) |
| `jira:entityProperty` | JQL alias `loopCloserStatus` |
| `rovo:agent`, `action` | Loop Closer agent and its five actions |
| `rovo:mcp` | The same actions as MCP tools |
| `graph:connector` | Approved FMEA rows in Teamwork Graph |
| `sql` | Forge SQL storage for FMEAs, revisions, links and proposals |

## Install and test

See [INSTALL.md](INSTALL.md) for judge testing steps. Example data is in [demo/](demo/).

## Develop

```
npm install
cd static/ui && npm install && npm run build && cd ../..
npx vitest run
forge deploy -e development
forge install --product jira -e development
```

## Limits

- The workflow validator is a Forge Preview module and works in company-managed projects only.
- The gate reads an issue property. A user with Edit Issue permission can change it through the REST API; the bypass stays visible in the FMEA revision history.
- The default Action Priority table is an editable example, not the AIAG-VDA handbook table.
