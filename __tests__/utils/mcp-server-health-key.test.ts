import { describe, expect, it } from "vitest";
import type { MCPServerConfig } from "#/types/mcp-server";
import { REDACTED_MCP_SECRET_VALUE } from "#/utils/mcp-config";
import {
  getMcpServerHealthKey,
  type McpServerHealthScope,
} from "#/utils/mcp-server-health-key";

const BACKEND_A: McpServerHealthScope = {
  backendId: "backend-a",
  connectionRevision: 0,
};

/** Build a key in the default backend scope used by structural-key tests. */
const healthKey = (
  server: MCPServerConfig,
  scope: McpServerHealthScope = BACKEND_A,
): string => getMcpServerHealthKey(scope, server);

const GITHUB: MCPServerConfig = {
  id: "shttp-0",
  type: "shttp",
  name: "github",
  url: "https://api.githubcopilot.com/mcp/",
  auth: { strategy: "api_key", value: "github_pat_real" },
};

describe("getMcpServerHealthKey", () => {
  it("is stable across positional ids and secret-value forms of the same server", () => {
    // The same stored server appears with plaintext at install time, the
    // redaction placeholder after a settings read, and a shifted positional
    // id after an unrelated delete — all must share one health entry.
    const redactedLater: MCPServerConfig = {
      ...GITHUB,
      id: "shttp-3",
      auth: { strategy: "api_key", value: REDACTED_MCP_SECRET_VALUE },
    };

    expect(healthKey(redactedLater)).toBe(healthKey(GITHUB));
  });

  it("distinguishes same-shaped servers by name", () => {
    // Duplicate installs of one catalog entry are stored as `github` and
    // `github_1`; their credentials (and health) are independent.
    const second: MCPServerConfig = { ...GITHUB, name: "github_1" };

    expect(healthKey(second)).not.toBe(healthKey(GITHUB));
  });

  it("changes when the structural config changes", () => {
    const movedUrl: MCPServerConfig = {
      ...GITHUB,
      url: "https://other.example.com/mcp",
    };

    expect(healthKey(movedUrl)).not.toBe(healthKey(GITHUB));
  });

  it("tracks stdio env structure but not env values", () => {
    const stdio: MCPServerConfig = {
      id: "stdio-0",
      type: "stdio",
      name: "slack",
      command: "npx",
      args: ["-y", "@zencoderai/slack-mcp-server"],
      env: { SLACK_BOT_TOKEN: "xoxb-one" },
    };
    const rotatedToken: MCPServerConfig = {
      ...stdio,
      env: { SLACK_BOT_TOKEN: "xoxb-two" },
    };
    const extraEnvVar: MCPServerConfig = {
      ...stdio,
      env: { SLACK_BOT_TOKEN: "xoxb-one", SLACK_TEAM_ID: "T01" },
    };

    expect(healthKey(rotatedToken)).toBe(healthKey(stdio));
    expect(healthKey(extraEnvVar)).not.toBe(healthKey(stdio));
  });

  it("isolates identical server structures by backend", () => {
    const backendB: McpServerHealthScope = {
      backendId: "backend-b",
      connectionRevision: 0,
    };

    expect(healthKey(GITHUB, backendB)).not.toBe(healthKey(GITHUB));
  });

  it("invalidates health when the backend connection revision changes", () => {
    const rotatedConnection: McpServerHealthScope = {
      ...BACKEND_A,
      connectionRevision: 1,
    };

    expect(healthKey(GITHUB, rotatedConnection)).not.toBe(healthKey(GITHUB));
  });
});
