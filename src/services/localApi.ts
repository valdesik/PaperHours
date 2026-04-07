/**
 * Local REST API server for PaperHours.
 * Runs on localhost:9876 and allows external tools (IDE plugins, browser extensions)
 * to read/write time entries.
 *
 * Since Tauri WebView can't run an HTTP server directly,
 * this uses a polling approach: external tools write to a shared file,
 * and PaperHours polls for changes.
 *
 * Alternative: Use Tauri's IPC or a Rust-based HTTP server plugin.
 *
 * For now, we expose a simple protocol via localStorage bridge.
 * IDE plugins can communicate via:
 * 1. File-based: write JSON to ~/.paperhours/ide-state.json
 * 2. Clipboard-based: copy special format
 * 3. URL scheme: paperhours://start?project=X&description=Y
 */

export interface IDEState {
  projectPath: string;
  projectName: string;
  fileName: string;
  language: string;
  branch: string;
  timestamp: string;
}

export interface AutoTrackSuggestion {
  projectName: string;
  description: string;
  source: "jetbrains" | "vscode" | "xcode";
}

/**
 * Read IDE state from the shared file.
 * JetBrains/VS Code plugins write to this file.
 */
export async function readIDEState(): Promise<IDEState | null> {
  try {
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const { homeDir } = await import("@tauri-apps/api/path");
    const home = await homeDir();
    const content = await readTextFile(`${home}/.paperhours/ide-state.json`);
    return JSON.parse(content);
  } catch {
    return null;
  }
}

/**
 * Generate a VS Code extension settings snippet.
 */
export function getVSCodeExtensionConfig(): string {
  return JSON.stringify({
    "paperhours.enabled": true,
    "paperhours.statePath": "~/.paperhours/ide-state.json",
    "paperhours.updateInterval": 30,
  }, null, 2);
}

/**
 * Generate a JetBrains plugin config snippet.
 */
export function getJetBrainsPluginConfig(): string {
  return `# Add to your JetBrains IDE
# File > Settings > Plugins > Marketplace > Search "PaperHours Time Tracker"
# Or manually configure:
paperhours.state.path=~/.paperhours/ide-state.json
paperhours.update.interval=30`;
}

/**
 * Simple script that JetBrains/VS Code can run to update state.
 * Save as ~/.paperhours/update-state.sh and call from IDE hooks.
 */
export function getUpdateScript(): string {
  return `#!/bin/bash
# PaperHours IDE State Updater
# Called by IDE on project/file change

STATE_FILE="$HOME/.paperhours/ide-state.json"
mkdir -p "$(dirname "$STATE_FILE")"

PROJECT_PATH="\${1:-$(pwd)}"
PROJECT_NAME="$(basename "$PROJECT_PATH")"
FILE_NAME="\${2:-}"
LANGUAGE="\${3:-}"
BRANCH="$(cd "$PROJECT_PATH" 2>/dev/null && git branch --show-current 2>/dev/null || echo "")"

cat > "$STATE_FILE" << EOF
{
  "projectPath": "$PROJECT_PATH",
  "projectName": "$PROJECT_NAME",
  "fileName": "$FILE_NAME",
  "language": "$LANGUAGE",
  "branch": "$BRANCH",
  "timestamp": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
}
EOF`;
}

/**
 * Match IDE project to a PaperHours project by name similarity.
 */
export function matchProject(
  ideName: string,
  projects: { id: string; name: string }[]
): { id: string; name: string } | null {
  const lower = ideName.toLowerCase();
  // Exact match
  const exact = projects.find((p) => p.name.toLowerCase() === lower);
  if (exact) return exact;
  // Contains match
  const contains = projects.find((p) =>
    lower.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(lower)
  );
  return contains ?? null;
}
