import { tool } from "../toolkit/_tool.js"
import { changedFiles, gitAnomalies, repoInfo, scratchDir, snapshot } from "../dev-tools/_repo.js"
import { isLive, listSessions, rootRecordFor } from "../dev-tools/_sessions.js"
import { activityLogPath, readActivity, summarizeActivity } from "./_pipeline_core.js"

const statusOf = (i: any) => (i.untracked ? "new" : i.deleted ? "deleted" : i.orig ? "renamed" : "modified")

async function activityFor(info: any, root: any) {
  if (!root) return { available: false, reason: "no session record (pipeline-guard plugin inactive or session unknown)" }
  try {
    const rootId = root.rootId || root.sessionId
    const summary = await summarizeActivity(readActivity(info, rootId))
    return { available: summary.events > 0, log_file: activityLogPath(info, rootId), ...summary }
  } catch (e: any) {
    return { available: false, reason: `activity log unreadable: ${e && e.message}` }
  }
}

export default tool({
  description:
    "Read-only report of the current pipeline session: baseline, changed files (session / pre-existing / unattributed), Git anomalies, and other live root sessions. `activity` includes recorded tool and step counts, permission decisions and timeouts, totals and recent entries for denials and guard blocks. Use `activity.log_file` for the full retained JSONL history. Use this report instead of guessing what changed with `git diff HEAD~1`.",
  args: {},
  async execute(_args, context) {
    const info = repoInfo(context.directory || context.worktree)
    if (!info) return JSON.stringify({ error: "not a git repository" })
    const root = rootRecordFor(info, context.sessionID)
    const items = changedFiles(info)
    const baselineDirty = new Set<string>((root && root.baseline && root.baseline.dirty) || [])
    const claimed = new Set<string>(Object.keys((root && root.files) || {}))
    const entry = (i: any) => ({ path: i.path, status: statusOf(i), ...(i.orig ? { from: i.orig } : {}) })
    const session = items.filter((i) => claimed.has(i.path) && !baselineDirty.has(i.path)).map(entry)
    const preExisting = items.filter((i) => baselineDirty.has(i.path)).map(entry)
    const unattributed = items.filter((i) => !claimed.has(i.path) && !baselineDirty.has(i.path)).map(entry)
    const now = snapshot(info)
    const mine = new Set(claimed)
    const others = listSessions(info)
      .filter((r: any) => r.sessionId === r.rootId && (!root || r.sessionId !== root.sessionId) && isLive(r))
      .map((r: any) => ({ session: r.sessionId, agent: r.agent, overlapping_files: Object.keys(r.files || {}).filter((f) => mine.has(f)) }))
    const out: any = {
      degraded: !root || !root.baseline,
      base_commit: (root && root.baseline && root.baseline.head) || now.head,
      branch: now.branch,
      baseline_dirty: [...baselineDirty].sort(),
      changed: { session, pre_existing: preExisting, unattributed },
      untracked_files_need_full_read: items.filter((i) => i.untracked).map((i) => i.path),
      anomalies: gitAnomalies(root && root.baseline, now),
      other_active_sessions: others,
      scratch_dir: scratchDir(info),
      activity: await activityFor(info, root),
      how_to_diff: "tracked: `git diff <base_commit> -- <path>`; new (untracked) files are in no diff, read them in full.",
    }
    if (out.degraded) {
      out.warning =
        "No session baseline is registered (pipeline-guard plugin inactive or session unknown). Treat the 'session' bucket as unreliable and use the explorer's `Session baseline` block for base_commit and pre-existing files."
    }
    if (out.anomalies.length) {
      out.warning = `${out.warning ? out.warning + " " : ""}Branches, worktrees, stashes or the checked-out branch changed during this session: report this to the user.`
    }
    return JSON.stringify(out, null, 2)
  },
})
