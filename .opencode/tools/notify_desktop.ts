import { tool } from "@opencode-ai/plugin"
import { execSync } from "child_process"
import { readFileSync } from "node:fs"

type NotifyStrategy = "wsl-powershell" | "notify-send" | "osascript" | "none"

function detectPlatform(): NotifyStrategy {
    const platform = process.platform

    if (platform === "darwin") {
        return "osascript"
    }

    if (platform === "win32") {
        return "wsl-powershell"
    }

    // Linux: check if running inside WSL
    if (platform === "linux") {
        try {
            const version = readFileSync("/proc/version", "utf8")
            if (/microsoft|wsl/i.test(version)) {
                // WSL detected - try powershell.exe
                try {
                    execSync("which powershell.exe", { stdio: "ignore" })
                    return "wsl-powershell"
                } catch {
                    // powershell.exe not in PATH even in WSL
                }
            }
        } catch {
            // /proc/version not readable
        }

        // Native Linux: check for notify-send
        try {
            execSync("which notify-send", { stdio: "ignore" })
            return "notify-send"
        } catch {
            // notify-send not available
        }
    }

    return "none"
}

function sanitizeShell(input: string): string {
    return input.replace(/'/g, "'\\''")
}

function sendWslPowershell(title: string, message: string): void {
    const safeTitle = title.replace(/'/g, "''")
    const safeMessage = message.replace(/'/g, "''")
    const command = `powershell.exe -NoProfile -Command "Import-Module BurntToast; New-BurntToastNotification -Text '${safeTitle}', '${safeMessage}'"`
    execSync(command, { timeout: 10_000 })
}

function sendNotifySend(title: string, message: string): void {
    const safeTitle = sanitizeShell(title)
    const safeMessage = sanitizeShell(message)
    execSync(`notify-send '${safeTitle}' '${safeMessage}'`, { timeout: 10_000 })
}

function sendOsascript(title: string, message: string): void {
    const safeTitle = title.replace(/"/g, '\\"')
    const safeMessage = message.replace(/"/g, '\\"')
    execSync(
        `osascript -e 'display notification "${safeMessage}" with title "${safeTitle}"'`,
        { timeout: 10_000 }
    )
}

export default tool({
    description:
        "Envia uma notificacao nativa para a area de trabalho do usuario. " +
        "Detecta automaticamente o ambiente (WSL/Windows via BurntToast, Linux via notify-send, macOS via osascript). " +
        "Se nenhum mecanismo estiver disponivel, retorna a mensagem formatada como fallback sem erro.",
    args: {
        title: tool.schema
            .string()
            .describe("Titulo da notificacao (ex: 'Executor', 'Task Concluida')"),
        message: tool.schema
            .string()
            .describe("Mensagem de status (ex: 'A task 5 foi finalizada com sucesso.')"),
    },
    async execute({ title, message }) {
        const strategy = detectPlatform()

        try {
            switch (strategy) {
                case "wsl-powershell":
                    sendWslPowershell(title, message)
                    return `Notificacao enviada via BurntToast (WSL/Windows): [${title}] ${message}`

                case "notify-send":
                    sendNotifySend(title, message)
                    return `Notificacao enviada via notify-send (Linux): [${title}] ${message}`

                case "osascript":
                    sendOsascript(title, message)
                    return `Notificacao enviada via osascript (macOS): [${title}] ${message}`

                case "none":
                    return (
                        `[NOTIFICATION] [${title}] ${message} ` +
                        `(Nenhum mecanismo de notificacao nativa detectado neste ambiente. ` +
                        `Suportados: WSL+BurntToast, notify-send, osascript.)`
                    )
            }
        } catch (error: any) {
            return (
                `[NOTIFICATION FALLBACK] [${title}] ${message} ` +
                `(Falha ao enviar via ${strategy}: ${error.message})`
            )
        }
    },
})