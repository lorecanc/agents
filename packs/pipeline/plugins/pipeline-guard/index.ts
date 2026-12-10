// pipeline-guard: keeps `pipeline-*` and `*-pipeline-*` agent sessions inside the repository.
//
// Scope: acts ONLY on sessions whose agent name matches `pipeline-*` or `*-pipeline-*`
// (any fork: hybrid-, mistral-, free-, ...). Every other session is untouched.
//
// What it does for pipeline sessions (V2 plugin API)
//   shell.create.before    TMPDIR/TMP/TEMP/PIPELINE_SCRATCH -> a scratch dir inside the repo
//                          (so mktemp, test runners, etc. never write to /var/folders or /tmp)
//   tool.execute.before    blocks writes outside the repo / into .git, git branch/worktree/stash/
//                          reset/commit commands, and edits to files another LIVE session is changing;
//                          rejects the third consecutive identical tool call (V2 has no doom_loop action)
//   tool.execute.after     records which files the session edited (used by pipeline_state/commit)
//   event subscription     tracks busy/idle; when idle: stops the service the session started with
//                          dev_serve, compares git state with the baseline and warns if
//                          branches, worktrees or stashes appeared
//   permission events      record requests and replies, and expire unanswered ops shell requests
//   session.compaction     keeps the session baseline and touched files in the compacted context
//   activity log           appends tool calls (ok / error / denied), guard blocks, permission events and
//                          per-session step counts to <git-common-dir>/opencode-pipeline/logs/<rootId>.jsonl
//                          (read back by pipeline_state as `activity`)
//
// Fail-open: anything unexpected (unparseable command, no git repo, API differences) lets the call
// through. Permissions in the agent files remain the primary control; this is defense in depth.
// Emergency switch: OPENCODE_PIPELINE_GUARD=off

import path from "node:path"

import { Plugin } from "@opencode/plugin"

import {
  ensureScratch,
  gitAnomalies,
  isInside,
  realpathLoose,
  repoInfo,
  scratchDir,
  snapshot,
  toRel,
} from "../../tools/dev-tools/_repo.js"
import { isLive, readSession, writeSession } from "../../tools/dev-tools/_sessions.js"
import { FILE_WRITE_TOOLS, bashWriteTargets, checkBash, checkWritePath, editTargets, isShellTool } from "../../tools/dev-tools/_bash_guard.js"
import { appendActivity, clipText, deleteRootChildren, isDenialText, conflictingClaims, isPipelineAgent, removeStaleSessions, roleOf } from "../../tools/pipeline/_pipeline_core.js"
import { stopServicesOwnedBy } from "../../tools/dev-tools/_serve.js"

const HEARTBEAT_MS = 30_000
const CONFLICT_WAIT_MS = 250
const OPS_PERMISSION_TIMEOUT_MS = 120_000
const EXECUTION_END_EVENTS = new Set(["session.execution.succeeded", "session.execution.failed", "session.execution.interrupted"])
const INTERNAL_AGENTS = new Set(["title", "summary", "compaction"])
// V2 has no `doom_loop` permission action, so the guard reproduces it with separate inspection and mutation limits.
// Keep at most the larger limit of signatures per session and MAX_SESSIONS sessions.
const DOOM_LOOP_LIMIT = 3
const DOOM_LOOP_READ_LIMIT = 6
const DOOM_LOOP_MAX_SESSIONS = 500
const READ_ONLY_INSPECTION_TOOLS = new Set([
  "read", "view", "grep", "glob", "lsp", "pipeline_state", "dev_env",
  "opencode_read_mcp_resource", "opencode_list_mcp_resources",
])
const READ_ONLY_CODEBASE_MEMORY_TOOLS = new Set([
  "codebase-memory-mcp_search_graph", "codebase-memory-mcp_search_code", "codebase-memory-mcp_trace_path",
  "codebase-memory-mcp_get_code_snippet", "codebase-memory-mcp_query_graph", "codebase-memory-mcp_get_architecture",
  "codebase-memory-mcp_get_graph_schema", "codebase-memory-mcp_list_projects", "codebase-memory-mcp_index_status",
  "codebase-memory-mcp_detect_changes",
])

class GuardBlock extends Error {
  conflict?: { source: string; sessions: string[] }
}

// One process-level exit listener for any number of plugin instances.
const exitCallbacks = new Set()
function runExitCallbacks() {
  for (const cb of exitCallbacks) {
    try {
      cb()
    } catch {
      /* ignore */
    }
  }
}

function onProcessExit(fn) {
  if (exitCallbacks.size === 0) process.once("exit", runExitCallbacks)
  exitCallbacks.add(fn)
  return () => {
    exitCallbacks.delete(fn)
    if (exitCallbacks.size === 0) process.off("exit", runExitCallbacks)
  }
}

/**
 * V2 plugin setup. `Plugin.define` is an identity function, so returning this function is enough.
 * `ctx` is the plugin context: location.directory, session/tool/shell/permission hooks.
 */
export async function setupPipelineGuard(ctx, options = {}) {
  const disabled = options.disabled === true || String(process.env.OPENCODE_PIPELINE_GUARD ?? "").toLowerCase() === "off"
  if (disabled) return () => {}

  const directory = ctx?.location?.directory || process.cwd()
  /** sessionId -> { pipeline, agent, rootId, rootKnown, directory } */
  const sessions = new Map()
  /** rootId -> registry record (mirrors the file in <git-common-dir>/opencode-pipeline/sessions) */
  const roots = new Map()
  /**
   * Directory -> root session ids. `shell.create.before` carries no sessionID in V2, so this index
   * is the only link between a shell call and a pipeline root. It is a heuristic: when two live
   * pipeline roots share (or contain) the shell cwd we cannot tell which one issued it, so the
   * hook fails open and logs instead of injecting the wrong scratch directory.
   */
  const rootsByDir = new Map()
  const infos = new Map()
  const lastWrite = new Map()
  /** Repository path key -> in-flight tool owner, held from execute.before through execute.after. */
  const inFlightWrites = new Map()
  let writeReservationSequence = 0
  /** sessionId -> { llm, tools, flushedLlm, flushedTools } (per-session step counters) */
  const steps = new Map()
  /** Tool calls already logged by the after hook, native stream or guard. */
  const loggedCalls = new Set()
  /** Open permission requests and recently seen replies, keyed by OpenCode request id. */
  const permissionAsks = new Map()
  const permissionReplies = new Set()
  /** sessionId -> signatures of the last consecutive identical tool calls (doom-loop guard) */
  const streaks = new Map()
  const eventStream = new AbortController()

  const disposers = []
  const keep = (handle) => {
    if (typeof handle === "function") disposers.push(handle)
    else if (handle && typeof handle.dispose === "function") disposers.push(() => handle.dispose())
    return handle
  }

  const infoFor = (cwd) => {
    const dir = cwd || directory
    if (!dir) return null
    if (infos.has(dir)) return infos.get(dir)
    let info = null
    try {
      info = repoInfo(dir)
    } catch {
      info = null
    }
    if (info) infos.set(dir, info)
    return info
  }

  const log = (level, message) => {
    const line = `[pipeline-guard] ${message}`
    if (level === "error") console.error(line)
    else console.warn(line)
  }

  async function fetchSession(id) {
    try {
      const res = await ctx.session.get({ sessionID: id })
      const data = res && res.data !== undefined ? res.data : res
      if (data && typeof data === "object" && (data.id || "parentID" in data)) return data
    } catch {
      /* session lookup is fail-open */
    }
    return null
  }

  /** Walk parentID links up to the root session. rootKnown=false when the API could not tell. */
  async function resolveRoot(sessionId) {
    let current = sessionId
    for (let depth = 0; depth < 8; depth++) {
      const data = await fetchSession(current)
      if (!data) return { rootId: current, rootKnown: depth > 0 }
      const parent = data.parentID || data.parentId || null
      if (!parent) return { rootId: current, rootKnown: true }
      current = parent
    }
    return { rootId: current, rootKnown: false }
  }

  function persist(rec, force = false) {
    const info = infoFor(rec.cwd)
    if (!info) return
    const now = Date.now()
    if (!force && now - (lastWrite.get(rec.sessionId) || 0) < HEARTBEAT_MS) return
    lastWrite.set(rec.sessionId, now)
    rec.updatedAt = now
    try {
      writeSession(info, rec)
    } catch (e) {
      log("warn", `cannot write session record: ${e.message}`)
    }
  }

  function persistChild(s, busy = true) {
    if (!s || s.rootId === s.sessionId) return null
    const info = infoFor(s.directory || directory)
    if (!info) return null
    const now = Date.now()
    const previous = s.childRec || readSession(info, s.sessionId)
    const rec = {
      ...(previous || {}),
      sessionId: s.sessionId,
      rootId: s.rootId,
      agent: s.agent,
      role: roleOf(s.agent),
      pid: process.pid,
      cwd: s.directory || directory,
      busy,
      startedAt: previous?.startedAt || now,
      updatedAt: now,
      files: previous?.rootId === s.rootId && !(busy && !previous.busy) ? (previous.files || {}) : {},
    }
    s.childRec = rec
    try {
      writeSession(info, rec)
    } catch (e) {
      log("warn", `cannot write child session record: ${e.message}`)
    }
    return rec
  }

  function releaseInFlight(sessionId, callID = null) {
    for (const [key, owner] of inFlightWrites) {
      if (owner.sessionId === sessionId && (!callID || owner.callID === callID)) inFlightWrites.delete(key)
    }
  }

  function inFlightConflict(info, rootId, rel, callerSessionId) {
    const prefix = `${info.stateDir}\u0000${rootId}\u0000${rel}\u0000`
    for (const [key, owner] of inFlightWrites) {
      if (key.startsWith(prefix) && owner.sessionId !== callerSessionId) return owner
    }
    return null
  }

  function trackRoot(rec) {
    const key = realpathLoose(rec.cwd || directory)
    let ids = rootsByDir.get(key)
    if (!ids) {
      ids = new Set()
      rootsByDir.set(key, ids)
    }
    ids.add(rec.sessionId)
  }

  /** Live roots whose repository directory contains (or equals) the shell cwd. */
  function liveRootsFor(cwd) {
    const abs = realpathLoose(cwd || directory)
    const out = []
    for (const [dir, ids] of rootsByDir) {
      if (!isInside(dir, abs)) continue
      for (const id of ids) {
        const rec = roots.get(id)
        if (rec && isLive(rec)) out.push(rec)
      }
    }
    return out
  }

  /** True when this repository has ever registered a pipeline root (used only for the skip log). */
  function hasTrackedRootFor(cwd) {
    const abs = realpathLoose(cwd || directory)
    for (const dir of rootsByDir.keys()) if (isInside(dir, abs)) return true
    return false
  }

  function newRoot(rootId, agent, cwd, info) {
    let baseline = null
    try {
      baseline = snapshot(info)
    } catch {
      /* no baseline: pipeline_state reports degraded */
    }
    const rec = {
      sessionId: rootId, rootId, agent, pid: process.pid, cwd, startedAt: Date.now(), updatedAt: Date.now(),
      busy: true, baseline, files: {}, anomalies: [],
    }
    roots.set(rootId, rec)
    trackRoot(rec)
    try {
      removeStaleSessions(info)
    } catch {
      /* ignore */
    }
    persist(rec, true)
    return rec
  }

  function ensureRoot(rootId, agent, info) {
    let rec = roots.get(rootId)
    if (rec) {
      trackRoot(rec)
      return rec
    }
    const onDisk = readSession(info, rootId)
    // Reuse a record only if this very process owns it (a stale one from a dead process gets a fresh baseline).
    if (onDisk && onDisk.pid === process.pid) {
      rec = onDisk
      roots.set(rootId, rec)
      trackRoot(rec)
      return rec
    }
    return newRoot(rootId, agent, directory, info)
  }

  async function register(sessionId, agent) {
    if (!sessionId) return null
    const known = sessions.get(sessionId)
    if (known && known.agent === agent) return known
    if (!isPipelineAgent(agent)) {
      // Hidden internal agents (title generation, summaries, compaction) run on the SAME session id,
      // possibly after the pipeline agent's first step: they must not switch the guard off.
      if (known && known.pipeline && INTERNAL_AGENTS.has(agent)) return known
      const entry = { pipeline: false, agent }
      sessions.set(sessionId, entry)
      return entry
    }
    const { rootId, rootKnown } = await resolveRoot(sessionId)
    const s: any = { pipeline: true, agent, rootId, rootKnown, directory, sessionId }
    sessions.set(sessionId, s)
    const info = infoFor(directory)
    if (!info) return s
    ensureRoot(rootId, agent, info)
    if (rootId !== sessionId) {
      persistChild(s, true)
    }
    return s
  }

  const rootRec = (s) => (s ? roots.get(s.rootId) : null)

  // ------------------------------------------------------------ activity log (never throws)

  function record(sessionId, event) {
    try {
      const s = sessions.get(sessionId)
      if (!s || !s.pipeline || !s.rootId) return
      const info = infoFor(s.directory || directory)
      if (!info) return
      appendActivity(info, s.rootId, { ...event, sessionId, agent: s.agent })
    } catch {
      /* logging must never interfere */
    }
  }

  const callKey = (sessionId, callID) => `${sessionId}\u0000${callID}`

  function markLogged(sessionId, callID) {
    if (!callID) return
    if (loggedCalls.size > 5000) loggedCalls.clear()
    loggedCalls.add(callKey(sessionId, callID))
  }

  function counter(sessionId) {
    let c = steps.get(sessionId)
    if (!c) {
      c = { llm: 0, tools: 0, flushedLlm: 0, flushedTools: 0 }
      steps.set(sessionId, c)
    }
    return c
  }

  function flushSteps(sessionId) {
    const c = steps.get(sessionId)
    if (!c || (c.llm === c.flushedLlm && c.tools === c.flushedTools)) return
    c.flushedLlm = c.llm
    c.flushedTools = c.tools
    record(sessionId, { type: "steps", llm_calls: c.llm, tool_calls: c.tools })
  }

  const callSubject = (tool, args) => {
    if (!args || typeof args !== "object") return undefined
    if (isShellTool(tool)) return clipText(args.command)
    const p = args.filePath || args.file_path || args.path
    return typeof p === "string" ? clipText(p, 200) : undefined
  }

  const callIdOf = (event) => event?.id || event?.callID || event?.callId || null

  /** JSON with object keys sorted at every level, so key order cannot defeat the signature. */
  function stableStringify(value) {
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`
    if (value && typeof value === "object") {
      const fields = Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      return `{${fields.join(",")}}`
    }
    return JSON.stringify(value) ?? "null"
  }

  function callSignature(tool, input) {
    let serialized = ""
    try {
      serialized = stableStringify(input && typeof input === "object" ? input : {})
    } catch {
      /* circular input: fall back to an empty signature (never blocks on the serializer) */
    }
    return `${tool}\u0000${serialized}`
  }

  /**
   * Record an allowed call and reject the third consecutive identical one. Runs only after the
   * path/shell checks pass, so a call they already block never reaches this function.
   */
  function noteToolCall(sessionId, tool, input) {
    const signature = callSignature(tool, input)
    let history = streaks.get(sessionId)
    if (!history) {
      if (streaks.size >= DOOM_LOOP_MAX_SESSIONS) {
        const oldest = streaks.keys().next().value
        if (oldest !== undefined) streaks.delete(oldest)
      }
      history = []
      streaks.set(sessionId, history)
    }
    // A different call ends the current streak; keep the history capped at the limit.
    if (history.length && history[history.length - 1] !== signature) history.length = 0
    history.push(signature)
    const limit = READ_ONLY_INSPECTION_TOOLS.has(tool) || READ_ONLY_CODEBASE_MEMORY_TOOLS.has(tool)
      ? DOOM_LOOP_READ_LIMIT
      : DOOM_LOOP_LIMIT
    if (history.length > limit) history.shift()
    if (history.length < limit) return
    throw blocked(
      `${tool} was called ${limit} times in a row with identical input (doom_loop).`,
      limit === DOOM_LOOP_READ_LIMIT
        ? "Reuse prior read output instead of re-reading identically."
        : "Bound the wait inside one command instead of polling with the same call: widen the timeout, add a readiness loop, or change the input.",
    )
  }

  function cancelPermissionTimers(sessionId) {
    for (const request of permissionAsks.values()) {
      if (request.sessionId === sessionId) clearTimeout(request.timer)
    }
  }

  async function expirePermission(id, request) {
    if (eventStream.signal.aborted || permissionAsks.get(id) !== request) return
    try {
      await ctx.permission.reply({
        sessionID: request.sessionId, requestID: id, decision: "reject",
        message: "Permission request timed out after 120 seconds without approval.",
      })
      record(request.sessionId, { type: "permission_timeout", id })
    } catch (e) {
      // OpenCode may already have accepted a reply while its event is still in transit.
      if (permissionAsks.has(id) && !eventStream.signal.aborted) {
        log("warn", `cannot expire permission request ${id}: ${clipText(e.message)}`)
      }
    }
  }

  function onPermissionEvent(type, data) {
    const { sessionID: sessionId } = data
    const s = sessions.get(sessionId)
    if (!s?.pipeline) return
    const replied = type === "permission.replied"
    const id = replied ? data.requestID : data.id
    if (typeof id !== "string" || !id || permissionReplies.has(id)) return
    const request = permissionAsks.get(id)
    if (replied) {
      if (request && request.sessionId !== sessionId) return
      clearTimeout(request?.timer)
      permissionAsks.delete(id)
      if (permissionReplies.size >= 5000) permissionReplies.delete(permissionReplies.values().next().value)
      permissionReplies.add(id)
      record(sessionId, { type: "permission", event: type, id, ...request?.detail, decision: data.reply ?? "unknown" })
      return
    }
    if (request) return
    const detail = {
      permission: data.action || null,
      pattern: Array.isArray(data.resources) ? clipText(data.resources.join(" | ")) : null,
      callId: data.source?.id || data.metadata?.callID || data.metadata?.callId || null,
    }
    const pending = { sessionId, detail, timer: undefined }
    permissionAsks.set(id, pending)
    record(sessionId, { type: "permission", event: type, id, ...detail, decision: null })
    if (roleOf(s.agent) === "ops" && isShellTool(detail.permission) && typeof ctx.permission.reply === "function") {
      const timer = setTimeout(() => void expirePermission(id, pending), OPS_PERMISSION_TIMEOUT_MS)
      timer.unref?.()
      pending.timer = timer
    }
  }

  function onPartUpdated(props) {
    const part = props.part
    if (!part || part.type !== "tool" || !part.state || part.state.status !== "error") return
    if (part.callID && loggedCalls.has(callKey(part.sessionID, part.callID))) return
    const s = sessions.get(part.sessionID)
    if (!s || !s.pipeline) return
    releaseInFlight(part.sessionID, part.callID)
    markLogged(part.sessionID, part.callID)
    const error = clipText(part.state.error)
    record(part.sessionID, {
      type: "tool", tool: part.tool, callId: part.callID || null, ok: false, error,
      ...(callSubject(part.tool, part.state.input) !== undefined ? { command: callSubject(part.tool, part.state.input) } : {}),
      ...(isDenialText(part.state.error) ? { denied: true } : {}),
    })
  }

  function onNativeToolEvent(type, data) {
    const { sessionID: id, id: callID } = data
    const s = sessions.get(id)
    if (!s?.pipeline || typeof callID !== "string" || loggedCalls.has(callKey(id, callID))) return
    if (type === "session.tool.input.started" || type === "session.tool.called") {
      s.toolEvents ||= new Map()
      const details = s.toolEvents.get(callID) || {}
      if (type === "session.tool.input.started") details.tool = data.name
      else details.input = data.input
      s.toolEvents.set(callID, details)
      return
    }
    const details = s.toolEvents?.get(callID)
    s.toolEvents?.delete(callID)
    if (type !== "session.tool.failed") return
    releaseInFlight(id, callID)
    markLogged(id, callID)
    const error = errorText(data.error)
    const tool = details?.tool || data.name || null
    record(id, {
      type: "tool", tool, callId: callID, ok: false, error: clipText(error),
      command: callSubject(tool, details?.input),
      ...(isDenialText(error) ? { denied: true } : {}),
    })
  }

  const errorText = (error) => typeof error === "string" ? error : error?.data?.message ?? error?.message ?? error?.name

  function touchBusy(s, at = Date.now()) {
    if (!s?.pipeline) return
    s.activeSince ??= at
    s.activityVersion = (s.activityVersion || 0) + 1
    const rec = rootRec(s)
    if (rec) {
      if (!rec.busy) {
        rec.busy = true
        persist(rec, true)
      } else persist(rec)
    }
    if (s.rootId !== s.sessionId) persistChild(s, true)
  }

  function ctxFor(s, cwd) {
    const info = infoFor(s.directory || directory)
    if (!info) return null
    return { info, cwd: cwd || s.directory || directory, scratch: scratchDir(info) }
  }

  const blocked = (reason, hint = "") => new GuardBlock(`[pipeline-guard] Blocked: ${reason}${hint ? ` ${hint}` : ""}`)

  function writeConflicts(info, s, targets) {
    const conflicts = []
    for (const rel of targets) {
      const claims = conflictingClaims(info, s.rootId, rel, Date.now(), s.sessionId)
      const inFlight = inFlightConflict(info, s.rootId, rel, s.sessionId)
      if (claims.length) conflicts.push({ rel, source: "claim", sessions: claims.map((claim) => claim.sessionId) })
      if (inFlight) conflicts.push({ rel, source: "in_flight", sessions: [inFlight.sessionId] })
    }
    return conflicts
  }

  async function reconcileConflicts(conflicts) {
    if (typeof ctx.session.wait !== "function") return
    const owners = new Set(conflicts.flatMap((conflict) => conflict.sessions))
    const controller = new AbortController()
    let timer
    const wait = async (id) => {
      const owner = sessions.get(id)
      if (!owner?.pipeline || owner.activeSince === undefined) return
      const version = owner.activityVersion
      try {
        await ctx.session.wait({ sessionID: id }, { signal: controller.signal })
        if (!controller.signal.aborted && !eventStream.signal.aborted &&
            sessions.get(id) === owner && owner.activityVersion === version && owner.activeSince !== undefined) {
          onIdle(id)
        }
      } catch {
        // Without an affirmative idle result the original conflict remains in force.
      }
    }
    try {
      await Promise.race([
        new Promise((resolve) => { timer = setTimeout(resolve, CONFLICT_WAIT_MS) }),
        Promise.all([...owners].map(wait)),
      ])
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
  }

  function onIdle(sessionId, at = Date.now()) {
    const s = sessions.get(sessionId)
    const rec = roots.get(sessionId)
    if (s?.activeSince !== undefined && at < s.activeSince) return
    const wasBusy = s?.activeSince !== undefined || rec?.busy || s?.childRec?.busy
    releaseInFlight(sessionId)
    cancelPermissionTimers(sessionId)
    streaks.delete(sessionId)
    flushSteps(sessionId)
    if (s) {
      s.activeSince = undefined
      if (wasBusy) s.idleAt = at
      s.toolEvents?.clear()
    }
    if (!wasBusy) return
    if (s && s.pipeline && s.rootId !== sessionId) {
      persistChild(s, false)
    }
    if (!rec?.busy) return
    rec.busy = false
    persist(rec, true)
    try {
      const info = infoFor(rec.cwd)
      // A service started for this session (dev_serve) must not outlive its work.
      if (info) void stopServicesOwnedBy(info, rec.sessionId).catch((e) => {
        log("warn", `stopping the session's service failed: ${e.message}`)
      })
    } catch (e) {
      log("warn", `stopping the session's service failed: ${e.message}`)
    }
    try {
      const info = infoFor(rec.cwd)
      if (info && rec.baseline) {
        const anomalies = gitAnomalies(rec.baseline, snapshot(info))
        rec.anomalies = anomalies
        if (anomalies.length) {
          const text = anomalies
            .map((a) => (a.kind === "branch_changed" ? `branch ${a.from} -> ${a.to}` : a.kind === "new_stashes" ? `${a.count} new stash(es)` : `${a.kind.replace("new_", "new ")}: ${a.items.join(", ")}`))
            .join("; ")
          log("warn", `git state changed during the session: ${text}`)
          record(rec.sessionId, { type: "warning", message: clipText(`git state changed during the session: ${text}`, 400) })
        }
      }
    } catch {
      /* ignore */
    }
    persist(rec, true)
  }

  function onRootEnded(rootId, at) {
    const root = roots.get(rootId)
    const rootSession = sessions.get(rootId)
    const info = infoFor(root?.cwd || rootSession?.directory || directory)
    for (const [id, session] of sessions) {
      if (id !== rootId && session.pipeline && session.rootId === rootId) onIdle(id, at)
    }
    if (info) deleteRootChildren(info, rootId)
  }

  function closeRegistry() {
    for (const request of permissionAsks.values()) clearTimeout(request.timer)
    permissionAsks.clear()
    for (const id of steps.keys()) flushSteps(id)
    const childRoots = new Map()
    for (const [id, s] of sessions) {
      if (s.pipeline && s.rootId !== id) {
        persistChild(s, false)
        childRoots.set(s.rootId, s.directory || directory)
      }
    }
    inFlightWrites.clear()
    for (const rec of roots.values()) {
      if (rec.pid !== process.pid) continue
      rec.busy = false
      persist(rec, true)
    }
    for (const [rootId, cwd] of childRoots) {
      const info = infoFor(cwd)
      if (info && !readSession(info, rootId)) deleteRootChildren(info, rootId)
    }
  }
  const offExit = onProcessExit(closeRegistry)

  // ---------------------------------------------------------------- hooks

  // chat.params -> model.request
  keep(await ctx.session.hook("model.request", async (event) => {
    try {
      const id = event?.sessionID || event?.sessionId
      if (!id || (event.kind && event.kind !== "primary") || INTERNAL_AGENTS.has(event.agent)) return
      const known = sessions.get(id)
      const agent = event?.agent || (known && known.agent)
      await register(id, agent)
      const s = sessions.get(id)
      if (s?.pipeline) counter(id).llm++
      touchBusy(s)
    } catch (e) {
      log("warn", `model.request: ${e.message}`)
    }
  }))

  // chat.message -> prompt
  keep(await ctx.session.hook("prompt", async (event) => {
    try {
      const id = event?.sessionID || event?.sessionId
      if (!id) return
      const known = sessions.get(id)
      const agent = event?.agent || (known && known.agent)
      if (!isPipelineAgent(agent)) return
      const s = await register(id, agent)
      const rec = s && s.rootId === id ? roots.get(s.rootId) : null
      if (rec && !rec.busy) {
        // new user turn on an idle root session: the baseline is "what is dirty now".
        const info = infoFor(rec.cwd)
        if (info) {
          try {
            rec.baseline = snapshot(info)
          } catch {
            /* keep previous */
          }
          rec.files = {}
          rec.anomalies = []
        }
      }
      touchBusy(s)
    } catch (e) {
      log("warn", `prompt: ${e.message}`)
    }
  }))

  // shell.env -> shell.create.before. No sessionID in V2: see rootsByDir.
  keep(await ctx.shell.hook("create.before", (event) => {
    try {
      if (!event || typeof event !== "object") return
      const matches = liveRootsFor(event.cwd)
      if (matches.length !== 1) {
        if (matches.length > 1) {
          log("warn", `shell env not injected: ${matches.length} live pipeline roots match ${event.cwd || directory}`)
        } else if (hasTrackedRootFor(event.cwd)) {
          log("warn", `shell env not injected: no live pipeline root matches ${event.cwd || directory}`)
        }
        return
      }
      const rec = matches[0]
      const info = infoFor(rec.cwd)
      if (!info) return
      const scratch = ensureScratch(info)
      if (!event.env || typeof event.env !== "object") event.env = {}
      event.env.TMPDIR = scratch
      event.env.TMP = scratch
      event.env.TEMP = scratch
      event.env.PIPELINE_SCRATCH = scratch
      event.env.GIT_EDITOR = ":"
      event.env.GIT_SEQUENCE_EDITOR = ":"
      event.env.GIT_MERGE_AUTOEDIT = "no"
      event.env.PIPELINE_SESSION = rec.sessionId
    } catch {
      /* fail open */
    }
  }))

  keep(await ctx.tool.hook("execute.before", async (event) => {
    let s
    const id = event?.sessionID || event?.sessionId
    try {
      s = sessions.get(id)
      if (!s || !s.pipeline) return
      counter(id).tools++
      touchBusy(s)
      const guardCtx = ctxFor(s)
      if (!guardCtx) return
      const role = roleOf(s.agent)
      const args = event.input && typeof event.input === "object" ? event.input : {}
      const writeRels = []
      if (isShellTool(event.tool)) {
        const cwd = typeof args.workdir === "string" ? path.resolve(guardCtx.cwd, args.workdir) : guardCtx.cwd
        const reason = checkBash(args.command, role, { ...guardCtx, cwd })
        if (reason) throw blocked(reason)
        if (s.rootKnown) {
          writeRels.push(...bashWriteTargets(args.command, { ...guardCtx, cwd }))
        }
      } else if (FILE_WRITE_TOOLS.has(event.tool)) {
        for (const target of editTargets(event.tool, args)) {
          const abs = path.resolve(guardCtx.cwd, target)
          const reason = checkWritePath(abs, guardCtx)
          if (reason) throw blocked(`${event.tool}: ${reason}`)
          if (s.rootKnown) {
            const rel = toRel(guardCtx.info, abs)
            if (rel) writeRels.push(rel)
          }
        }
      }
      const conflicts = writeConflicts(guardCtx.info, s, writeRels)
      if (conflicts.length) {
        await reconcileConflicts(conflicts)
        const clash = writeConflicts(guardCtx.info, s, writeRels)[0]
        if (clash) {
          const error = blocked(
            `${clash.rel} is being modified by another active opencode session (${clash.sessions.join(", ")}).`,
            "Wait for that session to finish or report the conflict to the orchestrator.",
          )
          error.conflict = { source: clash.source, sessions: clash.sessions }
          throw error
        }
      }
      noteToolCall(id, event.tool, args)
      const callID = callIdOf(event)
      for (const rel of writeRels) {
        const reservationId = `${callID || id}:${++writeReservationSequence}`
        const key = `${guardCtx.info.stateDir}\u0000${s.rootId}\u0000${rel}\u0000${reservationId}`
        inFlightWrites.set(key, { rootId: s.rootId, sessionId: id, callID })
      }
    } catch (e) {
      if (e instanceof GuardBlock) {
        markLogged(id, callIdOf(event))
        const subject = callSubject(event.tool, event.input)
        record(id, {
          type: "guard_block", tool: event.tool, callId: callIdOf(event),
          ...(subject !== undefined ? { command: subject } : {}),
          reason: clipText(e.message.replace(/^\[pipeline-guard\] Blocked: /, ""), 400),
          ...(e.conflict ? { conflict_source: e.conflict.source, blocking_sessions: e.conflict.sessions } : {}),
        })
        throw e
      }
      log("warn", `tool.execute.before: ${e.message}`)
    }
  }))

  keep(await ctx.tool.hook("execute.after", async (event) => {
    const id = event?.sessionID || event?.sessionId
    const tool = event?.tool
    const args = event?.input && typeof event.input === "object" ? event.input : {}
    const callId = callIdOf(event)
    releaseInFlight(id, callId)
    try {
      const s = sessions.get(id)
      s?.toolEvents?.delete(callId)
      if (s && s.pipeline && !(callId && loggedCalls.has(callKey(id, callId)))) {
        markLogged(id, callId)
        const subject = callSubject(tool, args)
        const meta = event?.result?.metadata && typeof event.result.metadata === "object" ? event.result.metadata : {}
        const exit = Number.isInteger(meta.exit) ? meta.exit : Number.isInteger(meta.exitCode) ? meta.exitCode : undefined
        const failed = event?.status === "error" || (isShellTool(tool) && exit !== undefined && exit !== 0)
        record(id, {
          type: "tool", tool, callId, ok: !failed,
          ...(subject !== undefined ? { command: subject } : {}),
          ...(exit !== undefined ? { exit } : {}),
          ...(failed ? { error: clipText(errorText(event.error) ?? (exit !== undefined ? `exit ${exit}` : undefined)) } : {}),
          ...(failed && isDenialText(errorText(event.error)) ? { denied: true } : {}),
        })
      }
    } catch {
      /* logging is fail-open */
    }
    try {
      const s = sessions.get(id)
      if (!s || !s.pipeline || (!FILE_WRITE_TOOLS.has(tool) && !isShellTool(tool))) return
      const rec = rootRec(s)
      const info = infoFor(s.directory)
      if (!rec || !info) return
      let rootChanged = false
      let childChanged = false
      const baseCwd = typeof args.workdir === "string"
        ? path.resolve(s.directory || directory, args.workdir)
        : (s.directory || directory)
      const targets = isShellTool(tool)
        ? bashWriteTargets(args.command, { info, cwd: baseCwd, scratch: scratchDir(info) })
        : editTargets(tool, args)
      for (const target of targets) {
        const rel = isShellTool(tool) ? target : toRel(info, path.resolve(baseCwd, target))
        if (rel) {
          const now = Date.now()
          if (!rec.files[rel]) {
            rec.files[rel] = now
            rootChanged = true
          }
          if (s.rootId !== id) {
            const child = s.childRec || persistChild(s, true)
            if (child) {
              child.files ||= {}
              if (child.busy && !child.files[rel]) {
                child.files[rel] = now
                childChanged = true
              }
            }
          }
        }
      }
      if (rootChanged) persist(rec, true)
      if (childChanged) persistChild(s, true)
    } catch {
      /* fail open */
    }
  }))

  function onEvent(event) {
    const { type, data = {} } = event
    if (type === "permission.asked" || type === "permission.replied") {
      onPermissionEvent(type, data)
      return
    }
    if (type === "message.part.updated") {
      onPartUpdated(data)
      return
    }
    if (type === "session.tool.input.started" || type === "session.tool.called" ||
        type === "session.tool.failed" || type === "session.tool.success") {
      onNativeToolEvent(type, data)
      return
    }

    const id = data.sessionID
    if (!id) return
    const at = Number.isFinite(event.created) ? event.created : Date.now()
    const s = sessions.get(id)
    if (type === "session.error" || type === "session.execution.failed") {
      record(id, { type: "session_error", error: clipText(errorText(data.error)) })
    }
    if (type === "session.execution.started" || (type === "session.status" && data.status?.type === "busy")) {
      if (s?.pipeline && (s.idleAt === undefined || at > s.idleAt)) touchBusy(s, at)
      return
    }
    const deleted = type === "session.deleted"
    if (deleted || EXECUTION_END_EVENTS.has(type) || type === "session.idle" ||
        (type === "session.status" && data.status?.type === "idle")) {
      if (s?.activeSince !== undefined && at < s.activeSince) return
      onIdle(id, at)
      if (deleted && roots.has(id)) onRootEnded(id, at)
    }
  }

  const readEvents = async () => {
    try {
      for await (const event of ctx.event.subscribe({ signal: eventStream.signal })) {
        if (eventStream.signal.aborted) break
        try {
          onEvent(event)
        } catch (e) {
          log("warn", `event: ${e.message}`)
        }
      }
    } catch (e) {
      if (!eventStream.signal.aborted) log("warn", `event stream: ${e.message}`)
    }
  }

  // The compaction payload shape is not pinned. Inject into an existing array field only; if none
  // exists, log and fail open instead of guessing a new shape.
  keep(await ctx.session.hook("compaction", (event) => {
    try {
      const id = event?.sessionID || event?.sessionId
      const s = sessions.get(id)
      const rec = rootRec(s)
      if (!s || !s.pipeline || !rec) return
      const files = Object.keys(rec.files || {})
      const lines = [
        "## Pipeline session state",
        "Preserve the user's requested outcomes and constraints, the chosen route and why, delegated work, file owners, open dependencies and retry counts. For each acceptance criterion, keep the observed check and result, or the reason it remains open. Carry forward the actual verdict (VERIFIED / PARTIALLY VERIFIED / UNVERIFIED / FAILED) when one exists.",
        rec.baseline ? `Session baseline: base_commit=${rec.baseline.head}, branch=${rec.baseline.branch}, baseline_dirty (${rec.baseline.dirty?.length || 0} total): ${JSON.stringify((rec.baseline.dirty || []).slice(0, 40))}` : "Session baseline: not registered",
        `Files claimed by this session (${files.length} total): ${JSON.stringify(files.slice(0, 60))}`,
        "Path lists above are previews. Consult pipeline_state for the full baseline and current changes before reviewing or committing.",
        "Workspace rules still apply: repo-only paths, scratch in $PIPELINE_SCRATCH, no branches/worktrees/stashes.",
      ]
      const field = ["context", "messages", "parts"].find((name) => Array.isArray(event[name]))
      if (!field) {
        log("warn", "compaction: no array field (context/messages/parts) to inject pipeline state")
        record(id, { type: "warning", message: "compaction: no array field to inject pipeline state" })
        return
      }
      event[field].push(lines.join("\n"))
    } catch {
      /* fail open */
    }
  }))

  const events = readEvents()
  return async () => {
    if (eventStream.signal.aborted) return
    eventStream.abort()
    offExit()
    streaks.clear()
    closeRegistry()
    for (const dispose of disposers.splice(0)) {
      try {
        await dispose()
      } catch {
        /* ignore */
      }
    }
    await events
  }
}

export default Plugin.define({
  id: "pipeline-guard",
  setup: setupPipelineGuard,
})
