# Loop Closer: install and test guide

Allow about 15 minutes. You need Jira Cloud admin rights on the test site. Rovo is optional: every step works without it.

## 1. Install

1. Open the [Forge production installation link](https://developer.atlassian.com/console/install/aaaf8a43-4d2e-43d9-aab0-70c967c798ab?signature=AYABeEc9dWEYjTdjq7F1UjO08eQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBWzGL7%2FmMgYJqapmB6u4EEAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDF6tWN0GDrOdNRNmZQIBEIA7gLb3wdhfbRCWBVCAs2J86KzBxaGa16g8Lc14KZ2CEc5Sw1DENvD0hcxVH8TZivVTmQF9qOilUoS3u8kAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH1P3sKzVSE%2FRj2JdZ%2B0QzrAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMCUkhcKqh4akCyqMLAgEQgDtixX7p0ABczNMZ1H6VdmujNiwqSFbPTp%2Bc9n1asSWgaENCSSt9JHDsrC0QJ9nsPxYbH4mgLLv0W3xEdwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbr5PURSBryk6fmSGYTtFqsAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw%2BrRnSZk9QTTM7Y2sCARCAO6FsGkGLx6ezsRaRk2BtPK86GGAuFj7ydiZo175wkUn4gX%2Fx%2FTUxcg%2B9Tjel4GA4peOoVTRv4k%2FRPwd8AgAAAAAMAAAQAAAAAAAAAAAAAAAAALpBpaIhbgmqAOTh7IGfUJv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLTv3FuDJrSTuKon%2FCst3IuUnHtMNJ3X0hyos7qVKrkLHtZPkME4oQP7RO1ifmsehM3wNyd2oqofBIZg3Hsw0pa4Bk%3D&product=jira) and pick your Jira site.
2. In Jira open **Apps › Loop Closer** in the sidebar. The page creates its storage on first use, so the first load can take about 15 seconds.

## 2. Load an FMEA

1. Click **Load example FMEA**. It opens the PFMEA "Brake caliper machining (example)" as draft Rev A.
2. Click **Approve Rev A** to make it the current revision.
3. Look around: **Worksheet**, **Control plan** (derived from the PFMEA), **Revisions**.

Optional, off the example path: click **Import CSV** and paste your own rows. The *Column headers* section shows the format. `demo/caliper-pfmea.csv` and `demo/caliper-dfmea.csv` are full examples. S, O and D are whole numbers from 1 to 10.

## 3. Set up the closure gate

The validator is a Forge Preview module and works only in **company-managed** projects.

1. Create a company-managed project, for example a Kanban software project with key `QC`.
2. Open **Project settings › Workflows** and click the edit icon of the workflow.
3. Select the transition into your closing status. In the default Kanban workflow this is the *Any status › Done* transition.
4. In the transition panel open **Rules › Validate details › +** (older editor: **Validators › Add validator**).
5. Choose **Loop Closer FMEA review gate**, click **Select**, then **Add**. No configuration is needed.
6. Click **Update workflow**.

The gate blocks only issues that Loop Closer marked as "FMEA review pending". Other issues close as usual.

## 4. Walk the loop

1. Create two issues in `QC`. Use your own wording or these:
   - "NCR: bore oversize, lot 2611"
   - "Customer complaint: caliper brake drag, piston bore oversize. Root cause tool wear on Op30 boring spindle."
2. Open the NCR. Add the panel once per issue: click the **Apps** icon under the issue title and choose **Loop Closer**.
   - In the 8D summary set **Issue kind** to **NCR** and click **Save 8D**. NCRs are evidence; they never block closing.
   - Click **Find rows to link** and link *Op30 Bore › Bore oversize › Tool wear* (best match first).
3. Open the complaint and add the **Loop Closer** panel the same way. Fill the 8D summary:
   - Issue kind **CAPA**, Found by **Customer**, tick **Escaped our detection controls**.
   - Fill D2 problem, D4 root cause, and D5 and D6 actions, then **Save 8D**.
4. Link the same FMEA row. The panel now shows **FMEA review pending**.
5. Try to move the CAPA to *Done*. Jira blocks it with the message "FMEA review pending…".
6. In the panel click **Suggest revision**. It proposes new O and D ratings within the range the evidence allows, with the evidence written out (for the example: O 3 › 5 and D 3 › 5).
   With Rovo: open Rovo chat, pick the **Loop Closer** agent, and ask "Review QC-2 against our FMEAs and draft a revision" (use your issue key).
7. Adjust a rating if you want, then click **Approve revision**. Rev B is created and the control plan is re-derived.
8. Move the CAPA to *Done*. It closes.
9. In **Apps › Loop Closer**:
   - **Revisions › Compare** Rev A and Rev B to see rating and control plan changes with the source issue.
   - **Risk vs reality** lists rows whose ratings contradict the linked evidence.

To close a CAPA without changing the FMEA, use **No change needed** in the panel and give a reason. The reason stays on the issue as the review record.

JQL: `loopCloserStatus = pending` lists CAPAs waiting for FMEA review.

## 5. Optional: MCP tools

The `rovo:mcp` module exposes five tools through the Atlassian MCP server:
`find-candidate-rows`, `get-risk-evidence`, `draft-proposal`, `explain-signal`, `list-open-reviews`.
Writes are drafts only. Approval happens in the Jira panel. See [SKILL.md](SKILL.md) for the agent-side usage guide.

To verify, connect an MCP client (Claude, Cursor) to the Atlassian MCP server, then try these prompts (use your issue key):

1. "Which CAPAs are waiting for FMEA review?" calls `list-open-reviews`; expect `QC-2` while its review is pending.
2. "Which FMEA rows match QC-2?" calls `find-candidate-rows`; expect *Op30 Bore › Bore oversize › Tool wear* ranked first.
3. "What evidence does that row have, and what O and D may I propose?" calls `get-risk-evidence`; expect the allowed range with linked NCR/CAPA keys.
4. "Draft a revision for QC-2 with O 5 and D 5." calls `draft-proposal`; expect a saved draft. Open the QC-2 panel to see it waiting for approval. A rating outside the allowed range is rejected.
5. "Why is that row flagged?" calls `explain-signal`.

## 6. Optional: Rovo search (Teamwork Graph connector)

1. As an org admin open **admin.atlassian.com › Connectors › Add connector**.
2. Search for "Loop Closer FMEA", name it, and click **Connect**. This accepts Atlassian's connector data terms.
3. In **Apps › Loop Closer › Settings** click **Re-index approved FMEAs**. Later approvals index automatically.
4. In Rovo search, try "tool wear risk".

Indexed rows are visible to every site user, because the connector does not copy permissions. If **Settings › Permissions › read** lists groups, Loop Closer does not index.

## Permissions

**Settings › Permissions** limits read, write and approve to Jira groups. Empty lists allow every licensed user. Site and Jira admins always pass.

## Known limitations

- The gate reads the issue property `loopcloser.review`. A user with Edit Issue permission can change it through the REST API. Loop Closer keeps the authoritative record (revision, source issue, approver, time) in its own storage, so a bypass shows in the revision history.
- The default Action Priority table is an editable example, not the AIAG-VDA handbook table.

## Developer verification log

- 2026-12-09, project QC, transition Approved › Done: property `pending` returned HTTP 400 with the gate message; `done` returned 204.
- 2026-12-09, `POST /rest/api/3/expression/evaluate`: property absent › true, `{"status":"pending"}` › false, `{"status":"done"}` › true.
- 2026-12-09: `loopCloserStatus = pending` returned QC-1 after linking.
- 2026-12-10, fresh developer site, production install via the installation link: steps 1 to 4 passed. Close blocked (HTTP 400 with the gate message) before approval, Rev B approved from the rule-based suggestion, close returned 204, `loopCloserStatus = done` returned the CAPA.
- 2026-12-10: default Rovo chat found "FMEA risk: Op30 Bore › Bore oversize › Tool wear" with the Rev C ratings (O7, D8).
