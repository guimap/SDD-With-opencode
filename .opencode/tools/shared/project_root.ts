import { promises as fs } from "node:fs"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

export type RootResolutionInput = {
    providedRoot?: string
    context?: any
    requireOpenSpec?: boolean
}

async function exists(targetPath: string) {
    try {
        await fs.access(targetPath)
        return true
    } catch {
        return false
    }
}

async function isDirectory(targetPath: string) {
    try {
        return (await fs.stat(targetPath)).isDirectory()
    } catch {
        return false
    }
}

async function run(cmd: string, args: string[], cwd: string) {
    try {
        const { stdout, stderr } = await execFileAsync(cmd, args, {
            cwd,
            maxBuffer: 10 * 1024 * 1024,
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

function unique(values: string[]) {
    return [...new Set(values.filter(Boolean))]
}

function parseProjectRootFromArgv() {
    const argv = process.argv.slice(2)

    for (let i = 0; i < argv.length; i++) {
        const value = argv[i]

        if (value.startsWith("--project-root=")) {
            return value.slice("--project-root=".length)
        }

        if (value.startsWith("--projectRoot=")) {
            return value.slice("--projectRoot=".length)
        }

        if (value === "--project-root" || value === "--projectRoot") {
            return argv[i + 1]
        }
    }

    return undefined
}

function baseDirsFromContext(context: any) {
    return unique(
        [
            context?.projectRoot,
            context?.workspaceRoot,
            context?.directory,
            context?.worktree,
            process.cwd(),
        ]
            .filter(Boolean)
            .map((value) => path.resolve(String(value)))
    )
}

async function looksLikeProjectRoot(dir: string, requireOpenSpec: boolean) {
    const hasOpenSpec = await isDirectory(path.join(dir, "openspec"))
    const hasOpenCode = await isDirectory(path.join(dir, ".opencode"))
    const hasGit = await isDirectory(path.join(dir, ".git"))

    if (requireOpenSpec) {
        return hasOpenSpec
    }

    return hasOpenSpec || hasOpenCode || hasGit
}

async function walkUpToProjectRoot(startDir: string, requireOpenSpec: boolean) {
    let current = path.resolve(startDir)

    while (true) {
        if (await looksLikeProjectRoot(current, requireOpenSpec)) {
            return current
        }

        const parent = path.dirname(current)
        if (parent === current) {
            return null
        }

        current = parent
    }
}

async function gitCommonDirToProjectRoot(startDir: string, requireOpenSpec: boolean) {
    const result = await run(
        "git",
        ["rev-parse", "--path-format=absolute", "--git-common-dir"],
        startDir
    )

    if (!result.ok || !result.stdout) {
        return null
    }

    const commonDir = path.resolve(startDir, result.stdout)
    const candidateRoot =
        path.basename(commonDir) === ".git" ? path.dirname(commonDir) : path.dirname(commonDir)

    if (await looksLikeProjectRoot(candidateRoot, requireOpenSpec)) {
        return candidateRoot
    }

    return walkUpToProjectRoot(candidateRoot, requireOpenSpec)
}

function expandSeedAgainstBases(seed: string, bases: string[]) {
    if (!seed) return []

    if (path.isAbsolute(seed)) {
        return [path.resolve(seed)]
    }

    return unique([
        ...bases.map((base) => path.resolve(base, seed)),
        path.resolve(process.cwd(), seed),
    ])
}

export async function resolveProjectRoot(input: RootResolutionInput = {}) {
    const requireOpenSpec = input.requireOpenSpec ?? true
    const context = input.context ?? {}
    const bases = baseDirsFromContext(context)

    const explicitSeeds = unique([
        input.providedRoot,
        process.env.OPENCODE_PROJECT_ROOT,
        process.env.PROJECT_ROOT,
        parseProjectRootFromArgv(),
    ].filter(Boolean) as string[])

    const candidates = unique([
        ...explicitSeeds.flatMap((seed) => expandSeedAgainstBases(seed, bases)),
        ...bases,
    ])

    const tried: string[] = []

    for (const candidate of candidates) {
        const resolvedCandidate = path.resolve(candidate)
        tried.push(resolvedCandidate)

        if (await looksLikeProjectRoot(resolvedCandidate, requireOpenSpec)) {
            return resolvedCandidate
        }

        const fromGit = await gitCommonDirToProjectRoot(resolvedCandidate, requireOpenSpec)
        if (fromGit) {
            return fromGit
        }

        const fromWalk = await walkUpToProjectRoot(resolvedCandidate, requireOpenSpec)
        if (fromWalk) {
            return fromWalk
        }
    }

    throw new Error(
        [
            "Não foi possível resolver a raiz do projeto.",
            "Passe `projectRoot` explicitamente, ou defina `OPENCODE_PROJECT_ROOT`, ou use `--project-root`.",
            `Caminhos tentados: ${tried.join(", ") || "(nenhum)"}`,
            requireOpenSpec
                ? "A raiz precisa conter a pasta `openspec/`."
                : "A raiz precisa parecer um workspace válido.",
        ].join(" ")
    )
}

export function resolveFromProjectRoot(projectRoot: string, maybeRelativePath?: string | null) {
    if (!maybeRelativePath) return null
    return path.isAbsolute(maybeRelativePath)
        ? maybeRelativePath
        : path.join(projectRoot, maybeRelativePath)
}

export async function ensureDir(dir: string) {
    await fs.mkdir(dir, { recursive: true })
}

export async function atomicWrite(filePath: string, content: string) {
    const tmp = `${filePath}.tmp`
    await fs.writeFile(tmp, content, "utf8")
    await fs.rename(tmp, filePath)
}

export async function atomicWriteJson(filePath: string, data: unknown) {
    await atomicWrite(filePath, `${JSON.stringify(data, null, 2)}\n`)
}

export async function readJson<T>(filePath: string): Promise<T> {
    return JSON.parse(await fs.readFile(filePath, "utf8")) as T
}

export function projectPaths(projectRoot: string) {
    return {
        projectRoot,
        boardDir: path.join(projectRoot, ".board"),
        boardTasksDir: path.join(projectRoot, ".board", "tasks"),
        boardStateDir: path.join(projectRoot, ".board", "state"),
        boardIndexPath: path.join(projectRoot, ".board", "index.json"),
        boardPlanningPath: path.join(projectRoot, ".board", "PLANNING.md"),
        boardAggregatorPath: path.join(projectRoot, ".board", "state", "aggregator.json"),
        logsDir: path.join(projectRoot, ".logs"),
        openspecDir: path.join(projectRoot, "openspec"),
        worktreeDir: path.join(projectRoot, "worktree"),
    }
}

export function slugify(input: string) {
    return input
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80)
}

export async function pathExists(targetPath: string) {
    return exists(targetPath)
}

export function asToolResult(data: unknown) {
    return JSON.stringify(data, null, 2)
}