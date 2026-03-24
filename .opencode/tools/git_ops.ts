import { tool } from "@opencode-ai/plugin"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import {
    resolveProjectRoot,
    resolveFromProjectRoot,
    ensureDir,
    projectPaths,
    slugify,
    pathExists,
    asToolResult,
} from "./shared/project_root"

const execFileAsync = promisify(execFile)

async function run(cmd: string, args: string[], cwd: string) {
    try {
        const { stdout, stderr } = await execFileAsync(cmd, args, {
            cwd,
            maxBuffer: 10 * 1024 * 1024,
        })
        return { ok: true, stdout: (stdout ?? "").trim(), stderr: (stderr ?? "").trim() }
    } catch (error: any) {
        return {
            ok: false,
            stdout: (error?.stdout ?? "").toString().trim(),
            stderr: (error?.stderr ?? error?.message ?? "").toString().trim(),
        }
    }
}

function defaultBranch(changeId: string, taskId: string, taskTitle: string) {
    return `feature/${changeId}__${taskId.replace(/\./g, "-")}-${slugify(taskTitle)}`.slice(0, 120)
}

function defaultWorktree(projectRoot: string, changeId: string, taskId: string, taskTitle: string) {
    const paths = projectPaths(projectRoot)
    return path.join(paths.worktreeDir, changeId, `${taskId.replace(/\./g, "-")}-${slugify(taskTitle)}`)
}

export const create_worktree = tool({
    description: "Cria ou reutiliza uma worktree para uma task.",
    args: {
        projectRoot: tool.schema.string().optional(),
        changeId: tool.schema.string(),
        taskId: tool.schema.string(),
        taskTitle: tool.schema.string(),
        baseRef: tool.schema.string().optional().default("HEAD"),
        branch: tool.schema.string().optional(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: false,
        })
        const paths = projectPaths(projectRoot)

        const branch = args.branch ?? defaultBranch(args.changeId, args.taskId, args.taskTitle)
        const worktreePath = defaultWorktree(projectRoot, args.changeId, args.taskId, args.taskTitle)
        const logPath = path.join(paths.logsDir, `${args.taskId.replace(/\./g, "-")}-${slugify(args.taskTitle)}.log`)

        await ensureDir(path.dirname(worktreePath))
        await ensureDir(path.dirname(logPath))

        if (await pathExists(worktreePath)) {
            return asToolResult({
                ok: true,
                projectRoot,
                reused: true,
                branch,
                worktreePath,
                logPath,
            })
        }

        const branchExists = await run("git", ["rev-parse", "--verify", branch], projectRoot)
        const cmd = branchExists.ok
            ? ["worktree", "add", worktreePath, branch]
            : ["worktree", "add", "-b", branch, worktreePath, args.baseRef ?? "HEAD"]

        const result = await run("git", cmd, projectRoot)
        if (!result.ok) {
            throw new Error(result.stderr || "Falha ao criar worktree")
        }

        return asToolResult({
            ok: true,
            projectRoot,
            reused: false,
            branch,
            worktreePath,
            logPath,
        })
    },
})

export const commit_worktree = tool({
    description: "Executa git add -A e git commit dentro de uma worktree.",
    args: {
        projectRoot: tool.schema.string().optional(),
        worktreePath: tool.schema.string(),
        message: tool.schema.string(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: false,
        })

        const worktreePath = resolveFromProjectRoot(projectRoot, args.worktreePath)!
        const status = await run("git", ["status", "--porcelain"], worktreePath)
        if (!status.ok) throw new Error(status.stderr || "Falha ao obter status do git")

        if (!status.stdout) {
            return asToolResult({
                ok: true,
                projectRoot,
                committed: false,
                reason: "No changes",
            })
        }

        const add = await run("git", ["add", "-A"], worktreePath)
        if (!add.ok) throw new Error(add.stderr || "Falha no git add")

        const commit = await run("git", ["commit", "-m", args.message], worktreePath)
        if (!commit.ok) throw new Error(commit.stderr || "Falha no git commit")

        const hash = await run("git", ["rev-parse", "HEAD"], worktreePath)

        return asToolResult({
            ok: true,
            projectRoot,
            committed: true,
            commit: hash.stdout,
            output: commit.stdout,
        })
    },
})

export const mergeback = tool({
    description: "Faz merge de uma branch de task em uma branch de unificação.",
    args: {
        projectRoot: tool.schema.string().optional(),
        sourceBranch: tool.schema.string(),
        targetBranch: tool.schema.string(),
        baseRef: tool.schema.string().optional().default("HEAD"),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: false,
        })
        const paths = projectPaths(projectRoot)

        const mergeRoot = path.join(paths.worktreeDir, "__merge__")
        const mergeWorktree = path.join(mergeRoot, slugify(args.targetBranch))

        await ensureDir(mergeRoot)

        const targetExists = await run("git", ["rev-parse", "--verify", args.targetBranch], projectRoot)
        if (!targetExists.ok) {
            const createTarget = await run("git", ["branch", args.targetBranch, args.baseRef ?? "HEAD"], projectRoot)
            if (!createTarget.ok) {
                throw new Error(createTarget.stderr || "Falha ao criar branch de unificação")
            }
        }

        if (!(await pathExists(mergeWorktree))) {
            const addWorktree = await run("git", ["worktree", "add", mergeWorktree, args.targetBranch], projectRoot)
            if (!addWorktree.ok) {
                throw new Error(addWorktree.stderr || "Falha ao criar worktree de merge")
            }
        }

        const merge = await run(
            "git",
            ["merge", "--no-ff", args.sourceBranch, "-m", `merge: ${args.sourceBranch} -> ${args.targetBranch}`],
            mergeWorktree
        )

        if (!merge.ok) {
            return asToolResult({
                ok: false,
                projectRoot,
                conflicted: true,
                sourceBranch: args.sourceBranch,
                targetBranch: args.targetBranch,
                error: merge.stderr || merge.stdout,
                mergeWorktree,
            })
        }

        const head = await run("git", ["rev-parse", "HEAD"], mergeWorktree)

        return asToolResult({
            ok: true,
            projectRoot,
            conflicted: false,
            sourceBranch: args.sourceBranch,
            targetBranch: args.targetBranch,
            commit: head.stdout,
            mergeWorktree,
        })
    },
})

export const remove_worktree = tool({
    description: "Remove uma worktree após merge ou descarte.",
    args: {
        projectRoot: tool.schema.string().optional(),
        worktreePath: tool.schema.string(),
        force: tool.schema.boolean().optional().default(false),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: false,
        })
        const worktreePath = resolveFromProjectRoot(projectRoot, args.worktreePath)!

        const result = await run(
            "git",
            args.force
                ? ["worktree", "remove", "--force", worktreePath]
                : ["worktree", "remove", worktreePath],
            projectRoot
        )

        if (!result.ok) {
            throw new Error(result.stderr || "Falha ao remover worktree")
        }

        return asToolResult({
            ok: true,
            projectRoot,
            removed: worktreePath,
        })
    },
})