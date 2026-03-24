import { tool } from "@opencode-ai/plugin"

export default tool({
    description: "Debug tool call payload",
    args: {
        projectRoot: tool.schema.string().optional(),
        changeId: tool.schema.string().optional(),
    },
    async execute(args, context) {
        return JSON.stringify(
            {
                receivedArgs: args,
                receivedContext: {
                    agent: context.agent,
                    directory: context.directory,
                    worktree: context.worktree,
                    sessionID: context.sessionID,
                    messageID: context.messageID,
                },
            },
            null,
            2
        )
    },
})