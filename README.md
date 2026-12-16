# Loop Closer

[![Demo video](https://img.shields.io/badge/demo-YouTube-red)](https://youtu.be/-xwz9eUAvJA)
[![Devpost](https://img.shields.io/badge/Devpost-Codegeist%202026-003e54)](https://devpost.com/software/loop-closer-hwrmx1)
[![Install](https://img.shields.io/badge/install-Jira%20Cloud-0052CC)](https://developer.atlassian.com/console/install/aaaf8a43-4d2e-43d9-aab0-70c967c798ab?signature=AYABeEc9dWEYjTdjq7F1UjO08eQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBWzGL7%2FmMgYJqapmB6u4EEAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDF6tWN0GDrOdNRNmZQIBEIA7gLb3wdhfbRCWBVCAs2J86KzBxaGa16g8Lc14KZ2CEc5Sw1DENvD0hcxVH8TZivVTmQF9qOilUoS3u8kAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH1P3sKzVSE%2FRj2JdZ%2B0QzrAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMCUkhcKqh4akCyqMLAgEQgDtixX7p0ABczNMZ1H6VdmujNiwqSFbPTp%2Bc9n1asSWgaENCSSt9JHDsrC0QJ9nsPxYbH4mgLLv0W3xEdwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbr5PURSBryk6fmSGYTtFqsAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw%2BrRnSZk9QTTM7Y2sCARCAO6FsGkGLx6ezsRaRk2BtPK86GGAuFj7ydiZo175wkUn4gX%2Fx%2FTUxcg%2B9Tjel4GA4peOoVTRv4k%2FRPwd8AgAAAAAMAAAQAAAAAAAAAAAAAAAAALpBpaIhbgmqAOTh7IGfUJv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLTv3FuDJrSTuKon%2FCst3IuUnHtMNJ3X0hyos7qVKrkLHtZPkME4oQP7RO1ifmsehM3wNyd2oqofBIZg3Hsw0pa4Bk%3D&product=jira)
![Runs on Atlassian](https://img.shields.io/badge/Runs%20on%20Atlassian-eligible-0052CC)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Privacy](https://img.shields.io/badge/privacy-PRIVACY.md-lightgrey)](PRIVACY.md)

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

## Screenshots

| CAPA panel: evidence-based revision | Closure gate blocks the CAPA |
|---|---|
| ![CAPA panel](docs/images/capa-panel.png) | ![Closure gate](docs/images/closure-gate.png) |

| Risk vs reality | Architecture |
|---|---|
| ![Risk vs reality](docs/images/risk-vs-reality.png) | ![Architecture](docs/images/architecture.png) |

## Architecture

```mermaid
flowchart LR
  subgraph Jira
    GP[jira:globalPage<br/>FMEA app]
    IP[jira:issuePanel<br/>CAPA panel]
    WV[jira:workflowValidator<br/>closure gate]
    EP[jira:entityProperty<br/>loopCloserStatus JQL]
  end
  SQL[(Forge SQL<br/>FMEAs, revisions, links, proposals)]
  subgraph Rovo
    AG[rovo:agent]
    AC[5 actions]
    MCP[rovo:mcp]
  end
  TWG[Teamwork Graph<br/>graph:connector]
  GP <--> SQL
  IP <--> SQL
  IP -- writes review status --> EP
  EP -- read by --> WV
  AG --> AC
  MCP --> AC
  AC <--> SQL
  SQL -- approved rows --> TWG
```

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

See [INSTALL.md](INSTALL.md) for judge testing steps. Example data is in [demo/](demo/). Third-party MCP agents (Claude, Cursor): see [SKILL.md](SKILL.md).

## Develop

Requires Node.js 24 (the manifest runtime is `nodejs24.x`) and the Forge CLI.

```
npm install
cd static/ui && npm install && npm run build && cd ../..
npx vitest run
npx tsc --noEmit
forge lint
forge deploy -e development
forge install --product jira -e development
```

## Limits

- The workflow validator is a Forge Preview module and works in company-managed projects only.
- The gate reads an issue property. A user with Edit Issue permission can change it through the REST API; the bypass stays visible in the FMEA revision history.
- The default Action Priority table is an editable example, not the AIAG-VDA handbook table.
