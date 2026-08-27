import type { Backend } from "#/api/backend-registry/types";
import type { MCPServerConfig } from "#/types/mcp-server";

/** Backend identity captured when an MCP health operation starts. */
export interface McpServerHealthScope {
  backendId: string;
  connectionRevision: number;
}

const sortedKeys = (record?: Record<string, string> | null): string[] =>
  Object.keys(record ?? {}).sort();

/**
 * Capture the backend fields that invalidate MCP connection health.
 *
 * The revision changes whenever the backend host or API key changes. Normalizing
 * an absent revision to zero keeps the scope stable for older stored backends.
 */
export function getMcpServerHealthScope(
  backend: Pick<Backend, "id" | "connectionRevision">,
): McpServerHealthScope {
  return {
    backendId: backend.id,
    connectionRevision: backend.connectionRevision ?? 0,
  };
}

/**
 * Stable backend-scoped identity for a server's health entry.
 *
 * Built from the server's structural, non-secret fields. Names are included
 * because persisted configs are keyed by name, which makes the key unique per
 * stored server and stable across list reordering. Secret VALUES are excluded:
 * the same credential legitimately appears as plaintext at install time,
 * `**********` in redacted settings, and ciphertext in test requests, so any
 * of them would make the key flap. A structural edit (URL, command, header
 * names, auth strategy, ...) therefore produces a new key, orphaning the old
 * health entry instead of misattributing it.
 */
export function getMcpServerHealthKey(
  scope: McpServerHealthScope,
  server: MCPServerConfig,
): string {
  const serverIdentity =
    server.type === "stdio"
      ? {
          type: server.type,
          name: server.name ?? "",
          command: server.command ?? "",
          args: server.args ?? [],
          envKeys: sortedKeys(server.env),
        }
      : {
          type: server.type,
          name: server.name ?? "",
          url: server.url ?? "",
          headerKeys: sortedKeys(server.headers),
          authStrategy: server.auth?.strategy ?? "",
          authHeaderName:
            server.auth?.strategy === "api_key"
              ? (server.auth.header_name ?? "")
              : "",
          authHeaderKeys:
            server.auth?.strategy === "header"
              ? sortedKeys(server.auth.headers)
              : [],
        };

  // Nest the server identity so backend fields can never collide with server
  // fields while keeping secret credential values out of the serialized key.
  return JSON.stringify({
    backendId: scope.backendId,
    connectionRevision: scope.connectionRevision,
    server: serverIdentity,
  });
}
