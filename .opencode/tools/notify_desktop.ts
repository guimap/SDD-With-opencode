import { tool } from "@opencode-ai/plugin"
import { execSync } from "child_process"

export default tool({
    description: "Envia uma notificação nativa para a área de trabalho do Windows (via WSL) para alertar o usuário.",
    args: {
        title: tool.schema
            .string()
            .describe("Título da notificação (ex: '🤖 Executor', '✅ Task Concluída')"),
        message: tool.schema
            .string()
            .describe("Mensagem de status (ex: 'A task 5 foi finalizada com sucesso.')"),
    },
    async execute({ title, message }) {
        try {
            // Sanitização para evitar que aspas simples da LLM quebrem o comando PowerShell
            const safeTitle = title.replace(/'/g, "''");
            const safeMessage = message.replace(/'/g, "''");

            const command = `powershell.exe -NoProfile -Command "Import-Module BurntToast; New-BurntToastNotification -Text '${safeTitle}', '${safeMessage}'"`;

            execSync(command);

            return `Notificação enviada com sucesso para o desktop: [${title}] ${message}`;
        } catch (error: any) {
            return `❌ Erro ao enviar notificação para o Windows: ${error.message}. O módulo BurntToast está instalado no Host?`;
        }
    },
})