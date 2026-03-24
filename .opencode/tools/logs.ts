import { tool } from "@opencode-ai/plugin"
import { promises as fs } from "node:fs"
import path from "node:path"
import {
    resolveProjectRoot,
    resolveFromProjectRoot,
    ensureDir,
    projectPaths,
    pathExists,
    asToolResult,
} from "./shared/project_root"

function nowIso() {
    return new Date().toISOString()
}

export const append = tool({
    description: "Acrescenta uma linha estruturada em um arquivo de log.",
    args: {
        projectRoot: tool.schema.string().optional(),
        logPath: tool.schema.string(),
        level: tool.schema.enum(["INFO", "WARN", "ERROR"]).optional().default("INFO"),
        message: tool.schema.string(),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: false,
        })
        const paths = projectPaths(projectRoot)
        const logPath = resolveFromProjectRoot(projectRoot, args.logPath)!

        await ensureDir(paths.logsDir)
        await ensureDir(path.dirname(logPath))

        const line = `${nowIso()} [${args.level}] [${context?.agent ?? "unknown-agent"}] ${args.message}\n`
        await fs.appendFile(logPath, line, "utf8")

        return asToolResult({
            ok: true,
            projectRoot,
            logPath,
        })
    },
})

export const read = tool({
    description: "Lê um arquivo de log específico.",
    args: {
        projectRoot: tool.schema.string().optional(),
        logPath: tool.schema.string(),
        tailLines: tool.schema.number().optional().default(200),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: false,
        })
        const logPath = resolveFromProjectRoot(projectRoot, args.logPath)!

        if (!(await pathExists(logPath))) {
            return asToolResult({
                ok: true,
                projectRoot,
                logPath,
                content: "",
            })
        }

        const content = await fs.readFile(logPath, "utf8")
        const lines = content.split(/\r?\n/).filter(Boolean)

        return asToolResult({
            ok: true,
            projectRoot,
            logPath,
            content: lines.slice(-args.tailLines).join("\n"),
        })
    },
})

export const tail_all = tool({
    description: "Lê o tail de todos os logs em .logs/.",
    args: {
        projectRoot: tool.schema.string().optional(),
        tailLines: tool.schema.number().optional().default(80),
    },
    async execute(args, context) {
        const projectRoot = await resolveProjectRoot({
            providedRoot: args.projectRoot,
            context,
            requireOpenSpec: false,
        })
        const paths = projectPaths(projectRoot)

        await ensureDir(paths.logsDir)

        const entries = await fs.readdir(paths.logsDir)
        const logs = await Promise.all(
            entries.map(async (name) => {
                const logPath = path.join(paths.logsDir, name)
                const stat = await fs.stat(logPath)
                if (!stat.isFile()) return null

                const content = await fs.readFile(logPath, "utf8")
                const lines = content.split(/\r?\n/).filter(Boolean)

                return {
                    logPath,
                    content: lines.slice(-args.tailLines).join("\n"),
                }
            })
        )

        return asToolResult({
            projectRoot,
            logs: logs.filter(Boolean),
        })
    },
})