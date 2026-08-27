import React from "react";
import {
  getMcpHealthSnapshot,
  subscribeMcpHealth,
} from "#/api/mcp-health/mcp-health-store";
import {
  probeMcpServerHealth,
  reauthorizeMcpServerHealth,
} from "#/api/mcp-health/probe-mcp-server-health";
import { useActiveBackend } from "#/contexts/active-backend-context";
import { UNCHECKED_MCP_HEALTH, type McpServerHealth } from "#/types/mcp-health";
import type { MCPServerConfig } from "#/types/mcp-server";
import {
  getMcpServerHealthKey,
  getMcpServerHealthScope,
} from "#/utils/mcp-server-health-key";

/**
 * Subscribe to an installed server's connection health and expose the
 * probe actions bound to its current config.
 */
export function useMcpServerHealth(server: MCPServerConfig) {
  const { backend } = useActiveBackend();
  const scope = getMcpServerHealthScope(backend);
  const key = getMcpServerHealthKey(scope, server);
  const health: McpServerHealth = React.useSyncExternalStore(
    subscribeMcpHealth,
    () => getMcpHealthSnapshot()[key] ?? UNCHECKED_MCP_HEALTH,
  );

  // Keep the latest config without re-creating the callbacks every render
  // (settings refetches rebuild the server objects each time).
  const serverRef = React.useRef(server);
  serverRef.current = server;
  const scopeRef = React.useRef(scope);
  scopeRef.current = scope;

  const probe = React.useCallback(
    () => probeMcpServerHealth(scopeRef.current, serverRef.current),
    [],
  );
  const reauthorize = React.useCallback(
    () => reauthorizeMcpServerHealth(scopeRef.current, serverRef.current),
    [],
  );

  return { health, probe, reauthorize };
}
