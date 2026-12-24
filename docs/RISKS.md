# Risks and limits

| Risk | Effect | What limits it |
| --- | --- | --- |
| LeetCode's endpoints are undocumented | Sync, runtime percentile or company lists stop | All calls are in `worker/src/leetcode.ts`. Manual logging always works |
| The bundled LeetCode list can age | A link or difficulty can be wrong | 152 well-known problems, checked against a public copy in December 2026. The Worker's full list replaces it |
| The LeetCode session cookie expires | Company lists and "optimal" stop | The Worker sends one "reconnect" message |
| Someone gets the Worker URL | Nothing without the token | Constant-time check; 503 when no token is set. Rotate it if a phone is lost |
| Someone gets the token | They can read your backup and spend your Claude budget | Daily cap, request size limit, spending limit in the Claude Console |
| The phone is lost | Data since the last cloud backup is gone | With a Worker, backups run after each sync. Without one, use Settings > Save to a file |
| Claude is wrong | Bad hint or grade | It never sets your grade; you do |
| Self-scoring is generous | Weak areas look strong | Checklists and model answers. Only you can fix this one |
| Result codes can be faked | You would only fool yourself | A checksum catches typing mistakes, nothing more |

## Not covered

- **Real assessments differ.** Projects imitate the common four-level format and
  its pace. Exact rules, tools and scoring vary by company and change.
- **The laptop runner does not isolate your code.** It runs with your rights,
  with time limits only. Do not run code you do not trust.
- **Quant games are simplified.** Play money, made-up dice and counterparties.
  Not investment advice.
- **Not in the App Store.** That needs a paid Apple account. Use Expo Go.
- **Remote push does not work in Expo Go.** The local reminder does.
