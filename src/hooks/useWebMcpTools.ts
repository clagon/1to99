"use client";

import { useEffect, useRef } from "react";
import { getModelContext, type WebMcpToolDefinition } from "@/lib/webmcp";

interface UseWebMcpToolsOptions {
  tools: WebMcpToolDefinition[];
  registrationKey: string;
  enabled?: boolean;
}

export function useWebMcpTools({
  tools,
  registrationKey,
  enabled = true,
}: UseWebMcpToolsOptions): void {
  const toolsRef = useRef<WebMcpToolDefinition[]>(tools);
  toolsRef.current = tools;

  useEffect(() => {
    if (!enabled) return;

    const modelContext = getModelContext();
    if (!modelContext?.registerTool) return;

    const initialTools = toolsRef.current;
    if (initialTools.length === 0) return;

    const registeredNames = initialTools.map((tool) => tool.name);
    const controller = new AbortController();

    const registerAll = async () => {
      for (const tool of initialTools) {
        if (controller.signal.aborted) return;

        const wrappedTool: WebMcpToolDefinition = {
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          ...(tool.annotations ? { annotations: tool.annotations } : {}),
          execute: async (input) => {
            const latest = toolsRef.current.find((t) => t.name === tool.name);
            if (!latest) {
              return {
                ok: false,
                message: `ツール「${tool.name}」は現在利用できません。`,
              };
            }
            return latest.execute(input ?? {});
          },
        };

        try {
          if (modelContext.unregisterTool) {
            await Promise.resolve()
              .then(() => modelContext.unregisterTool?.(tool.name))
              .catch(() => {});
          }

          if (controller.signal.aborted) return;

          await Promise.resolve(
            modelContext.registerTool?.(wrappedTool, {
              signal: controller.signal,
            })
          );
        } catch (error) {
          if (
            error instanceof DOMException &&
            (error.name === "AbortError" || error.name === "InvalidStateError")
          ) {
            continue;
          }
          console.warn(
            `[WebMCP] Failed to register tool "${tool.name}":`,
            error
          );
        }
      }
    };

    void registerAll();

    return () => {
      controller.abort();
      if (modelContext.unregisterTool) {
        for (const name of registeredNames) {
          void Promise.resolve()
            .then(() => modelContext.unregisterTool?.(name))
            .catch(() => {});
        }
      }
    };
  }, [registrationKey, enabled]);
}
