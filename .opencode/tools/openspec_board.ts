import { tool } from "@opencode-ai/plugin"
import { promises as fs } from "node:fs"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import {
    resolveProjectRoot,
    resolveFromProjectRoot,
    ensureDir,
    atomicWrite,
    atomicWriteJson,
    readJson,
    projectPaths,
    slugify,
    pathExists,
    asToolResult,
} from "./shared/project_root"

const execFileAsync = promisify(execFile)

type TaskStatus = "blocked" | "ready" | "claimed" | "running" | "done" | "failed"

type CliTask = {
    taskId: string
    title: string
    rawText: string
}

type TaskFile = {
    version: 1
    changeId: string
    taskId: string
    title: string
    rawText: string
    section: string
    description: string
    dependsOn: string[]
    blocks: string[]
    parallelizable: boolean

    status: TaskStatus
    done: boolean
    failed: boolean
    blockedReason: string | null

    owner: string | null
    taskFile: string
    worktreePath: string | null
    branch: string | null
    logPath: string | null

    dispatchedAt: string | null
    startedAt: string | null
    lastHeartbeatAt: string | null
    completedAt: string | null

    commit: string | null
    tests: string[]
    notes: string[]
    artifacts: string[]

    result: {
        summary: string | null
        risks: string[]
        nextSteps: string[]
    }

    openspecSource: {
        origin: "cli"
        extractedFrom: string[]
    }
}

type IndexFile = {
    version: 1
    changeId: string
    unificationBranch: string
    generatedAt: string
    updatedAt: string
    planningFile: string
    tasks: Array<{
        id: string
        title: string
        taskFile: string
    }>
    openspec: {
        commandsUsed: string[]
    }
}

type AggregatorState = {
    status: "idle" | "started" | "done" | "failed"
    startedAt: string | null
    completedAt: string | null
    targetBranch: string
    notes: string[]
}

function nowIso() {
    return new Date().toISOString()
}

function taskFilename(taskId: string, title: string) {
    return `${taskId.replace(/\./g, "-")}-${slugify(title)}.json`
}

async function run(cmd: string, args: string[], cwd: string) {
    try {
        const { stdout, stderr } = await execFileAsync(cmd, args, {
            cwd,
            maxBuffer: 20 * 1024 * 1024,
        })
        return {
            ok: true,
            stdout: (stdout ?? "").trim(),
            stderr: (stderr ?? "").trim(),
        }
    } catch (error: any) {
        return {
            ok: false,
            stdout: (error?.stdout ?? "").toString().trim(),
            stderr: (error?.stderr ?? error?.message ?? "").toString().trim(),
        }
    }
}

function parseJsonSafe(raw: string) {
    try {
        return JSON.parse(raw)
    } catch {
        return null
    }
}

function normalizeMaybeArray(input: any): any[] {
    if (Array.isArray(input)) return input
    if (Array.isArray(input?.items)) return input.items
    if (Array.isArray(input?.changes)) return input.changes
    if (Array.isArray(input?.results)) return input.results
    return []
}

function extractChangeIdFromListPayload(payload: any): string[] {
    const arr = normalizeMaybeArray(payload)
    const ids = arr
        .map((item) => item?.name ?? item?.id ?? item?.changeName ?? item?.changeId)
        .filter(Boolean)
    return [...new Set(ids)]
}

function parseTaskLine(line: string): CliTask | null {
    const trimmed = line.trim()
    if (!trimmed) return null

    const checkbox = trimmed.match(/^-+\s*\[(?: |x|X)\]\s+((?:\d+\.)*\d+)\s+(.+)$/)
    if (checkbox) {
        return {
            taskId: checkbox[1].trim(),
            title: checkbox[2].trim(),
            rawText: trimmed,
        }
    }

    const plain = trimmed.match(/^(?:✓\s+)?((?:\d+\.)*\d+)\s+(.+)$/)
    if (plain) {
        return {
            taskId: plain[1].trim(),
            title: plain[2].trim(),
            rawText: trimmed,
        }
    }

    return null
}

function toLines(value: unknown): string[] {
    if (typeof value === "string") {
        return value.split(/\r?\n/).filter(Boolean)
    }

    if (Array.isArray(value)) {
        return value.flatMap((item) => toLines(item))
    }

    if (value && typeof value === "object") {
        return Object.values(value as Record<string, unknown>).flatMap((item) => toLines(item))
    }

    return []
}

function normalizeTaskObject(obj: any): CliTask | null {
    if (!obj || typeof obj !== "object") return null

    const taskId =
        obj.taskId ??
        obj.id ??
        obj.number ??
        obj.key ??
        obj.task?.id ??
        obj.task?.taskId

    const title =
        obj.title ??
        obj.text ??
        obj.name ??
        obj.label ??
        obj.task?.title ??
        obj.task?.text

    if (typeof taskId === "string" && typeof title === "string") {
        return {
            taskId: taskId.trim(),
            title: title.trim(),
            rawText: typeof obj.rawText === "string" ? obj.rawText : `- [ ] ${taskId} ${title}`,
        }
    }

    return null
}

function dedupeTasks(tasks: CliTask[]) {
    const seen = new Set<string>()
    const out: CliTask[] = []

    for (const task of tasks) {
        const key = `${task.taskId}::${task.title}`
        if (seen.has(key)) continue
        seen.add(key)
        out.push(task)
    }

    return out.sort((a, b) =>
        a.taskId.localeCompare(b.taskId, undefined, { numeric: true })
    )
}

function extractTasksFromCli(showJson: any, applyJson: any): CliTask[] {
    const directCandidates = [
        applyJson?.tasks,
        applyJson?.taskList,
        applyJson?.items,
        applyJson?.checklist,
        applyJson?.instructions?.tasks,
        applyJson?.artifacts?.tasks,
        showJson?.tasks,
        showJson?.taskList,
        showJson?.change?.tasks,
        showJson?.artifacts?.tasks,
    ]

    const parsedDirect: CliTask[] = []

    for (const candidate of directCandidates) {
        if (!candidate) continue

        if (Array.isArray(candidate)) {
            for (const item of candidate) {
                if (typeof item === "string") {
                    const parsed = parseTaskLine(item)
                    if (parsed) parsedDirect.push(parsed)
                } else {
                    const parsed = normalizeTaskObject(item)
                    if (parsed) parsedDirect.push(parsed)
                }
            }
            continue
        }

        if (candidate && typeof candidate === "object") {
            const parsed = normalizeTaskObject(candidate)
            if (parsed) {
                parsedDirect.push(parsed)
                continue
            }
        }

        for (const line of toLines(candidate)) {
            const parsed = parseTaskLine(line)
            if (parsed) parsedDirect.push(parsed)
        }
    }

    if (parsedDirect.length > 0) {
        return dedupeTasks(parsedDirect)
    }

    const fallbackTasks: CliTask[] = []
    for (const line of [...toLines(applyJson), ...toLines(showJson)]) {
        const parsed = parseTaskLine(line)
        if (parsed) fallbackTasks.push(parsed)
    }

    return dedupeTasks(fallbackTasks)
}

async function resolveChangeId(projectRoot: string, explicit?: string) {
    if (explicit) return explicit

    const result = await run("openspec", ["list", "--changes", "--json"], projectRoot)
    if (!result.ok || !result.stdout) {
        throw new Error(result.stderr || "Falha ao listar changes via OpenSpec CLI")
    }

    const payload = parseJsonSafe(result.stdout)
    if (!payload) {
        throw new Error("Saída JSON inválida em openspec list --changes --json")
    }

    const ids = extractChangeIdFromListPayload(payload)

    if (ids.length === 0) {
        throw new Error("Nenhum change ativo encontrado via OpenSpec CLI")
    }

    if (ids.length > 1) {
        throw new Error(
            `Mais de um change ativo encontrado. Informe changeId explicitamente: ${ids.join(", ")}`
        )
    }

    return ids[0]
}

async function fetchCliPayloads(projectRoot: string, changeId?: string) {
    const resolvedChangeId = await resolveChangeId(projectRoot, changeId)

    const showResult = await run(
        "openspec",
        ["show", resolvedChangeId, "--json", "--no-interactive", "--type", "change"],
        projectRoot
    )
    if (!showResult.ok || !showResult.stdout) {
        throw new Error(showResult.stderr || `Falha em openspec show para ${resolvedChangeId}`)
    }

    const statusResult = await run(
        "openspec",
        ["status", "--change", resolvedChangeId, "--json"],
        projectRoot
    )
    if (!statusResult.ok || !statusResult.stdout) {
        throw new Error(statusResult.stderr || `Falha em openspec status para ${resolvedChangeId}`)
    }

    const applyResult = await run(
        "openspec",
        ["instructions", "apply", "--change", resolvedChangeId, "--json"],
        projectRoot
    )
    if (!applyResult.ok || !applyResult.stdout) {
        throw new Error(
            applyResult.stderr || `Falha em openspec instructions apply para ${resolvedChangeId}`
        )
    }

    const showJson = parseJsonSafe(showResult.stdout)
    const statusJson = parseJsonSafe(statusResult.stdout)
    const applyJson = parseJsonSafe(applyResult.stdout)

    if (!showJson) throw new Error("JSON inválido em openspec show")
    if (!statusJson) throw new Error("JSON inválido em openspec status")
    if (!applyJson) throw new Error("JSON inválido em openspec instructions apply")

    const tasks = extractTasksFromCli(showJson, applyJson)
    if (tasks.length === 0) {
        throw new Error(
            "Não foi possível extrair tasks da CLI do OpenSpec. Ajuste o parser para o payload atual da sua versão."
        )
    }

    return {
        changeId: resolvedChangeId,
        showJson,
        statusJson,
        applyJson,
        tasks,
    }
}

async function loadIndex(projectRoot: string) {
    const paths = projectPaths(projectRoot)
    if (!(await pathExists(paths.boardIndexPath))) {
        throw new Error("Board não inicializada: .board/index.json não encontrado")
    }
    return readJson<IndexFile>(paths.boardIndexPath)
}

async function loadTaskAbsolute(taskPath: string) {
    return readJson<TaskFile>(taskPath)
}

async function loadAllTasks(projectRoot: string, index?: IndexFile) {
    const idx = index ?? (await loadIndex(projectRoot))
    return Promise.all(
        idx.tasks.map(async (entry) => {
            const absolutePath = path.join(projectRoot, entry.taskFile)
            const task = await loadTaskAbsolute(absolutePath)
            return { absolutePath, task }
        })
    )
}

function recomputeStatuses(tasks: TaskFile[]) {
    const doneSet = new Set(
        tasks.filter((t) => t.status === "done").map((t) => t.taskId)
    )

    for (const task of tasks) {
        if (task.status === "done" || task.status === "failed") {
            task.done = task.status === "done"
            task.failed = task.status === "failed"
            continue
        }

        if (task.status === "claimed" || task.status === "running") {
            task.done = false
            task.failed = false
            continue
        }

        if (task.blockedReason) {
            task.status = "blocked"
            task.done = false
            task.failed = false
            continue
        }

        const depsSatisfied = task.dependsOn.every((dep) => doneSet.has(dep))
        task.status = depsSatisfied ? "ready" : "blocked"
        task.done = false
        task.failed = false
    }

    const blocksMap = new Map<string, string[]>()
    for (const task of tasks) blocksMap.set(task.taskId, [])
    for (const task of tasks) {
        for (const dep of task.dependsOn) {
            const arr = blocksMap.get(dep) ?? []
            arr.push(task.taskId)
            blocksMap.set(dep, arr)
        }
    }
    for (const task of tasks) {
        task.blocks = (blocksMap.get(task.taskId) ?? []).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true })
        )
    }
}

function renderPlanning(index: IndexFile, tasks: TaskFile[]) {
    const counts = {
        blocked: tasks.filter((t) => t.status === "blocked").length,
        ready: tasks.filter((t) => t.status === "ready").length,
        claimed: tasks.filter((t) => t.status === "claimed").length,
        running: tasks.filter((t) => t.status === "running").length,
        done: tasks.filter((t) => t.status === "done").length,
        failed: tasks.filter((t) => t.status === "failed").length,
    }

    const lines = tasks
        .sort((a, b) => a.taskId.localeCompare(b.taskId, undefined, { numeric: true }))
        .map((task) => {
            const check = task.status === "done" ? "x" : " "
            return [
                `- [${check}] ${task.taskId} ${task.title}`,
                `  - raw: \`${task.rawText}\``,
                `  - file: \`${task.taskFile}\``,
                `  - status: \`${task.status}\``,
                `  - depends_on: ${task.dependsOn.length ? task.dependsOn.map((x) => `\`${x}\``).join(", ") : "-"}`,
                `  - blocks: ${task.blocks.length ? task.blocks.map((x) => `\`${x}\``).join(", ") : "-"}`,
                `  - owner: ${task.owner ?? "-"}`,
                `  - branch: ${task.branch ?? "-"}`,
                `  - worktree: ${task.worktreePath ?? "-"}`,
                `  - log: ${task.logPath ?? "-"}`,
                `  - heartbeat: ${task.lastHeartbeatAt ?? "-"}`,
                `  - blocked_reason: ${task.blockedReason ?? "-"}`,
                `  - notes: ${task.notes.length ? task.notes.join(" | ") : "-"}`,
            ].join("\n")
        })
        .join("\n\n")

    return `# PLANNING - ${index.changeId}

## Summary
- change: \`${index.changeId}\`
- unification branch: \`${index.unificationBranch}\`
- generated at: \`${index.generatedAt}\`
- updated at: \`${index.updatedAt}\`
- source: \`OpenSpec CLI JSON\`

## Counters
- blocked: **${counts.blocked}**
- ready: **${counts.ready}**
- claimed: **${counts.claimed}**
- running: **${counts.running}**
- done: **${counts.done}**
- failed: **${counts.failed}**

## Tasks
${lines}
`
}

async function saveTask(taskPath: string, task: TaskFile) {
    await atomicWriteJson(taskPath, task)
}

async function saveIndex(projectRoot: string, index: IndexFile) {
    const paths = projectPaths(projectRoot)
    index.updatedAt = nowIso()
    await atomicWriteJson(paths.boardIndexPath, index)
}

async function refreshPlanning(projectRoot: string, index?: IndexFile) {
    const paths = projectPaths(projectRoot)
    const idx = index ?? (await loadIndex(projectRoot))
    const loaded = await loadAllTasks(projectRoot, idx)
    const tasks = loaded.map((x) => x.task)

    recomputeStatuses(tasks)

    for (const item of loaded) {
        await saveTask(item.absolutePath, item.task)
    }

    await atomicWrite(paths.boardPlanningPath, renderPlanning(idx, tasks))
}

export const fetch_change_from_cli = tool({
    description: "Busca o change e as tasks canônicas via OpenSpec CLI JSON.",
    args: {
        projectRoot: tool.schema.string().optional(),
        changeId: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const payloads = await fetchCliPayloads(projectRoot, args.changeId)

        return asToolResult({
            projectRoot,
            changeId: payloads.changeId,
            tasks: payloads.tasks,
            status: payloads.statusJson,
            show: payloads.showJson,
            instructionsApply: payloads.applyJson,
            commandsUsed: [
                `openspec show ${payloads.changeId} --json --no-interactive --type change`,
                `openspec status --change ${payloads.changeId} --json`,
                `openspec instructions apply --change ${payloads.changeId} --json`,
            ],
        })
    },
})

export const sync_from_cli = tool({
    description: "Gera a .board/ a partir das tasks retornadas pela OpenSpec CLI.",
    args: {
        projectRoot: tool.schema.string().optional(),
        changeId: tool.schema.string().optional(),
        unificationBranch: tool.schema.string().optional(),
        dependencyPlan: tool.schema
            .array(
                tool.schema.object({
                    taskId: tool.schema.string(),
                    dependsOn: tool.schema.array(tool.schema.string()).optional().default([]),
                    section: tool.schema.string().optional().default(""),
                    description: tool.schema.string().optional().default(""),
                    parallelizable: tool.schema.boolean().optional().default(true),
                })
            )
            .optional()
            .default([]),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const paths = projectPaths(projectRoot)

        await ensureDir(paths.boardDir)
        await ensureDir(paths.boardTasksDir)
        await ensureDir(paths.boardStateDir)

        const payloads = await fetchCliPayloads(projectRoot, args.changeId)
        const dependencyByTaskId = new Map(
            (args.dependencyPlan ?? []).map((item: any) => [item.taskId, item])
        )

        const generatedAt = nowIso()
        const index: IndexFile = {
            version: 1,
            changeId: payloads.changeId,
            unificationBranch: args.unificationBranch ?? `unification/${payloads.changeId}`,
            generatedAt,
            updatedAt: generatedAt,
            planningFile: ".board/PLANNING.md",
            tasks: [],
            openspec: {
                commandsUsed: [
                    `openspec show ${payloads.changeId} --json --no-interactive --type change`,
                    `openspec status --change ${payloads.changeId} --json`,
                    `openspec instructions apply --change ${payloads.changeId} --json`,
                ],
            },
        }

        const taskFiles: TaskFile[] = payloads.tasks.map((cliTask) => {
            const plan = dependencyByTaskId.get(cliTask.taskId)
            const relTaskFile = `.board/tasks/${taskFilename(cliTask.taskId, cliTask.title)}`

            return {
                version: 1,
                changeId: payloads.changeId,
                taskId: cliTask.taskId,
                title: cliTask.title,
                rawText: cliTask.rawText,
                section: plan?.section ?? "",
                description: plan?.description ?? "",
                dependsOn: [...(plan?.dependsOn ?? [])],
                blocks: [],
                parallelizable: plan?.parallelizable ?? true,

                status: (plan?.dependsOn?.length ?? 0) > 0 ? "blocked" : "ready",
                done: false,
                failed: false,
                blockedReason: null,

                owner: null,
                taskFile: relTaskFile,
                worktreePath: null,
                branch: null,
                logPath: null,

                dispatchedAt: null,
                startedAt: null,
                lastHeartbeatAt: null,
                completedAt: null,

                commit: null,
                tests: [],
                notes: [],
                artifacts: [],

                result: {
                    summary: null,
                    risks: [],
                    nextSteps: [],
                },

                openspecSource: {
                    origin: "cli",
                    extractedFrom: [
                        "openspec show --json --type change",
                        "openspec instructions apply --json",
                    ],
                },
            }
        })

        recomputeStatuses(taskFiles)

        index.tasks = taskFiles.map((task) => ({
            id: task.taskId,
            title: task.title,
            taskFile: task.taskFile,
        }))

        for (const task of taskFiles) {
            await saveTask(path.join(projectRoot, task.taskFile), task)
        }

        const aggregator: AggregatorState = {
            status: "idle",
            startedAt: null,
            completedAt: null,
            targetBranch: index.unificationBranch,
            notes: [],
        }

        await saveIndex(projectRoot, index)
        await atomicWriteJson(paths.boardAggregatorPath, aggregator)
        await refreshPlanning(projectRoot, index)

        return asToolResult({
            ok: true,
            projectRoot,
            board: ".board",
            changeId: index.changeId,
            planningFile: index.planningFile,
            tasks: index.tasks.length,
            ready: taskFiles.filter((t) => t.status === "ready").map((t) => t.taskId),
            blocked: taskFiles.filter((t) => t.status === "blocked").map((t) => t.taskId),
        })
    },
})

export const load_index = tool({
    description: "Lê o índice da board.",
    args: {
        projectRoot: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        return asToolResult(index)
    },
})

export const list_tasks = tool({
    description: "Lista tasks da board, com filtro opcional por status.",
    args: {
        projectRoot: tool.schema.string().optional(),
        status: tool.schema
            .enum(["blocked", "ready", "claimed", "running", "done", "failed"])
            .optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const loaded = await loadAllTasks(projectRoot, index)
        const tasks = loaded.map((x) => x.task)

        recomputeStatuses(tasks)

        for (const item of loaded) {
            await saveTask(item.absolutePath, item.task)
        }
        await refreshPlanning(projectRoot, index)

        return asToolResult(args.status ? tasks.filter((t) => t.status === args.status) : tasks)
    },
})

export const read_task = tool({
    description: "Lê um task.json pelo taskId ou pelo taskFile.",
    args: {
        projectRoot: tool.schema.string().optional(),
        taskId: tool.schema.string().optional(),
        taskFile: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })

        if (!args.taskId && !args.taskFile) {
            throw new Error("Informe taskId ou taskFile")
        }

        if (args.taskFile) {
            const absoluteTaskFile = resolveFromProjectRoot(projectRoot, args.taskFile)!
            const task = await loadTaskAbsolute(absoluteTaskFile)
            return asToolResult(task)
        }

        const index = await loadIndex(projectRoot)
        const match = index.tasks.find((t) => t.id === args.taskId)
        if (!match) throw new Error(`Task não encontrada: ${args.taskId}`)

        const task = await loadTaskAbsolute(path.join(projectRoot, match.taskFile))
        return asToolResult(task)
    },
})

export const claim_task = tool({
    description: "Faz o claim de uma task ready.",
    args: {
        projectRoot: tool.schema.string().optional(),
        taskId: tool.schema.string(),
        owner: tool.schema.string(),
        branch: tool.schema.string(),
        worktreePath: tool.schema.string(),
        logPath: tool.schema.string(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const loaded = await loadAllTasks(projectRoot, index)
        const tasks = loaded.map((x) => x.task)

        recomputeStatuses(tasks)

        for (const item of loaded) {
            await saveTask(item.absolutePath, item.task)
        }

        const match = loaded.find((entry) => entry.task.taskId === args.taskId)
        if (!match) throw new Error(`Task não encontrada: ${args.taskId}`)

        const task = match.task
        if (task.status !== "ready") {
            throw new Error(`Task ${task.taskId} não está ready. Status atual: ${task.status}`)
        }

        task.owner = args.owner
        task.branch = args.branch
        task.worktreePath = args.worktreePath
        task.logPath = args.logPath
        task.dispatchedAt = nowIso()
        task.status = "claimed"
        task.notes.push(`Claim by ${args.owner} at ${task.dispatchedAt}`)

        await saveTask(match.absolutePath, task)
        await refreshPlanning(projectRoot, index)

        return asToolResult({
            ok: true,
            projectRoot,
            taskId: task.taskId,
            taskFile: task.taskFile,
            status: task.status,
        })
    },
})

export const start_task = tool({
    description: "Marca a task como running.",
    args: {
        projectRoot: tool.schema.string().optional(),
        taskId: tool.schema.string(),
        note: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const match = index.tasks.find((t) => t.id === args.taskId)
        if (!match) throw new Error(`Task não encontrada: ${args.taskId}`)

        const taskPath = path.join(projectRoot, match.taskFile)
        const task = await loadTaskAbsolute(taskPath)

        task.status = "running"
        task.startedAt = task.startedAt ?? nowIso()
        task.lastHeartbeatAt = nowIso()
        task.blockedReason = null
        if (args.note) task.notes.push(args.note)

        await saveTask(taskPath, task)
        await refreshPlanning(projectRoot, index)

        return asToolResult({
            ok: true,
            projectRoot,
            taskId: task.taskId,
            status: task.status,
        })
    },
})

export const set_heartbeat = tool({
    description: "Atualiza heartbeat.",
    args: {
        projectRoot: tool.schema.string().optional(),
        taskId: tool.schema.string(),
        note: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const match = index.tasks.find((t) => t.id === args.taskId)
        if (!match) throw new Error(`Task não encontrada: ${args.taskId}`)

        const taskPath = path.join(projectRoot, match.taskFile)
        const task = await loadTaskAbsolute(taskPath)

        task.lastHeartbeatAt = nowIso()
        if (args.note) task.notes.push(args.note)

        await saveTask(taskPath, task)
        await refreshPlanning(projectRoot, index)

        return asToolResult({
            ok: true,
            projectRoot,
            taskId: task.taskId,
            lastHeartbeatAt: task.lastHeartbeatAt,
        })
    },
})

export const mark_task_done = tool({
    description: "Marca uma task como done.",
    args: {
        projectRoot: tool.schema.string().optional(),
        taskId: tool.schema.string(),
        commit: tool.schema.string().optional(),
        tests: tool.schema.array(tool.schema.string()).optional().default([]),
        summary: tool.schema.string().optional(),
        risks: tool.schema.array(tool.schema.string()).optional().default([]),
        nextSteps: tool.schema.array(tool.schema.string()).optional().default([]),
        artifacts: tool.schema.array(tool.schema.string()).optional().default([]),
        note: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const match = index.tasks.find((t) => t.id === args.taskId)
        if (!match) throw new Error(`Task não encontrada: ${args.taskId}`)

        const taskPath = path.join(projectRoot, match.taskFile)
        const task = await loadTaskAbsolute(taskPath)

        task.status = "done"
        task.done = true
        task.failed = false
        task.blockedReason = null
        task.completedAt = nowIso()
        task.lastHeartbeatAt = nowIso()
        task.commit = args.commit ?? task.commit
        task.tests = [...(args.tests ?? [])]
        task.artifacts = [...(args.artifacts ?? [])]
        task.result.summary = args.summary ?? task.result.summary
        task.result.risks = [...(args.risks ?? [])]
        task.result.nextSteps = [...(args.nextSteps ?? [])]
        if (args.note) task.notes.push(args.note)

        await saveTask(taskPath, task)
        await refreshPlanning(projectRoot, index)

        return asToolResult({
            ok: true,
            projectRoot,
            taskId: task.taskId,
            status: task.status,
        })
    },
})

export const mark_task_blocked = tool({
    description: "Marca uma task como blocked.",
    args: {
        projectRoot: tool.schema.string().optional(),
        taskId: tool.schema.string(),
        reason: tool.schema.string(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const match = index.tasks.find((t) => t.id === args.taskId)
        if (!match) throw new Error(`Task não encontrada: ${args.taskId}`)

        const taskPath = path.join(projectRoot, match.taskFile)
        const task = await loadTaskAbsolute(taskPath)

        task.status = "blocked"
        task.done = false
        task.failed = false
        task.blockedReason = args.reason
        task.lastHeartbeatAt = nowIso()
        task.notes.push(`BLOCKED: ${args.reason}`)

        await saveTask(taskPath, task)
        await refreshPlanning(projectRoot, index)

        return asToolResult({
            ok: true,
            projectRoot,
            taskId: task.taskId,
            status: task.status,
        })
    },
})

export const mark_task_failed = tool({
    description: "Marca uma task como failed.",
    args: {
        projectRoot: tool.schema.string().optional(),
        taskId: tool.schema.string(),
        reason: tool.schema.string(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const match = index.tasks.find((t) => t.id === args.taskId)
        if (!match) throw new Error(`Task não encontrada: ${args.taskId}`)

        const taskPath = path.join(projectRoot, match.taskFile)
        const task = await loadTaskAbsolute(taskPath)

        task.status = "failed"
        task.failed = true
        task.done = false
        task.blockedReason = null
        task.lastHeartbeatAt = nowIso()
        task.notes.push(`FAILED: ${args.reason}`)

        await saveTask(taskPath, task)
        await refreshPlanning(projectRoot, index)

        return asToolResult({
            ok: true,
            projectRoot,
            taskId: task.taskId,
            status: task.status,
        })
    },
})

export const status_report = tool({
    description: "Gera relatório consolidado da board.",
    args: {
        projectRoot: tool.schema.string().optional(),
        staleAfterMinutes: tool.schema.number().optional().default(15),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const index = await loadIndex(projectRoot)
        const loaded = await loadAllTasks(projectRoot, index)
        const tasks = loaded.map((x) => x.task)

        recomputeStatuses(tasks)

        const staleMs = (args.staleAfterMinutes ?? 15) * 60_000
        const now = Date.now()

        const detailed = tasks.map((task) => {
            let coderState: "idle" | "alive" | "stale" | "done" | "failed" = "idle"

            if (task.status === "done") coderState = "done"
            else if (task.status === "failed") coderState = "failed"
            else if (task.status === "claimed" || task.status === "running") {
                if (!task.lastHeartbeatAt) coderState = "stale"
                else {
                    const ageMs = now - new Date(task.lastHeartbeatAt).getTime()
                    coderState = ageMs > staleMs ? "stale" : "alive"
                }
            }

            return {
                taskId: task.taskId,
                title: task.title,
                status: task.status,
                owner: task.owner,
                branch: task.branch,
                worktreePath: task.worktreePath,
                logPath: task.logPath,
                blockedReason: task.blockedReason,
                dependsOn: task.dependsOn,
                coderState,
            }
        })

        return asToolResult({
            projectRoot,
            changeId: index.changeId,
            unificationBranch: index.unificationBranch,
            summary: {
                total: detailed.length,
                blocked: detailed.filter((t) => t.status === "blocked").length,
                ready: detailed.filter((t) => t.status === "ready").length,
                claimed: detailed.filter((t) => t.status === "claimed").length,
                running: detailed.filter((t) => t.status === "running").length,
                done: detailed.filter((t) => t.status === "done").length,
                failed: detailed.filter((t) => t.status === "failed").length,
                alive: detailed.filter((t) => t.coderState === "alive").length,
                stale: detailed.filter((t) => t.coderState === "stale").length,
            },
            tasks: detailed,
        })
    },
})

export const archive = tool({
    description: "Arquiva a board atual.",
    args: {
        projectRoot: tool.schema.string().optional(),
        archiveName: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: true,
        })
        const paths = projectPaths(projectRoot)
        const index = await loadIndex(projectRoot)

        const archiveBase = path.join(paths.boardDir, "archive")
        await ensureDir(archiveBase)

        const stamp = new Date().toISOString().replace(/[:.]/g, "-")
        const archiveName = args.archiveName ?? `${stamp}_${index.changeId}`
        const archiveTarget = path.join(archiveBase, archiveName)

        if (await pathExists(archiveTarget)) {
            throw new Error(`Archive já existe: ${archiveTarget}`)
        }

        await ensureDir(archiveTarget)

        const filesToCopy = [
            paths.boardPlanningPath,
            paths.boardIndexPath,
            paths.boardAggregatorPath,
            paths.boardTasksDir,
        ]

        for (const source of filesToCopy) {
            if (!(await pathExists(source))) continue
            const rel = path.relative(paths.boardDir, source)
            const dest = path.join(archiveTarget, rel)
            await ensureDir(path.dirname(dest))
            // @ts-ignore
            await fs.cp(source, dest, { recursive: true })
        }

        if (await pathExists(paths.boardTasksDir)) {
            const items = await fs.readdir(paths.boardTasksDir)
            for (const item of items) {
                await fs.rm(path.join(paths.boardTasksDir, item), { recursive: true, force: true })
            }
        }

        if (await pathExists(paths.boardAggregatorPath)) {
            await fs.rm(paths.boardAggregatorPath, { force: true })
        }

        if (await pathExists(paths.boardIndexPath)) {
            await fs.rm(paths.boardIndexPath, { force: true })
        }

        if (await pathExists(paths.boardPlanningPath)) {
            await fs.rm(paths.boardPlanningPath, { force: true })
        }

        return asToolResult({
            ok: true,
            projectRoot,
            archivedTo: path.relative(projectRoot, archiveTarget),
        })
    },
})