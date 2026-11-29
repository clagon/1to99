export interface WebMcpToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
}

export interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: WebMcpToolAnnotations;
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

export interface ModelContextApi {
  registerTool?: (
    tool: WebMcpToolDefinition,
    options?: { signal?: AbortSignal }
  ) => void | Promise<void>;
  unregisterTool?: (name: string) => void | Promise<void>;
}

export function getModelContext(): ModelContextApi | null {
  if (typeof window === "undefined") return null;
  const docContext = (document as Document & { modelContext?: ModelContextApi })
    .modelContext;
  if (docContext) return docContext;
  const navContext = (navigator as Navigator & { modelContext?: ModelContextApi })
    .modelContext;
  return navContext ?? null;
}
