/**
 * Resolves external URLs to titles using configured integrations.
 * Paste a Linear/Jira/GitHub/Notion URL → get the task title back.
 */

import { loadIntegrationConfig } from "./integrations";

export interface ResolvedLink {
  title: string;
  source: "linear" | "github" | "jira" | "notion" | "unknown";
  url: string;
}

// Patterns
const LINEAR_RE = /linear\.app\/.*\/issue\/([A-Z]+-\d+)/;
const GITHUB_ISSUE_RE = /github\.com\/([^/]+)\/([^/]+)\/issues\/(\d+)/;
const GITHUB_PR_RE = /github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/;
const JIRA_RE = /([a-zA-Z0-9.-]+)\.atlassian\.net\/browse\/([A-Z]+-\d+)/;
const NOTION_RE = /notion\.so\/.*-([a-f0-9]{32})/;

export async function resolveUrl(url: string): Promise<ResolvedLink | null> {
  const config = loadIntegrationConfig();

  // Linear — only needs API key for URL resolve (teamId not required)
  const linearMatch = url.match(LINEAR_RE);
  if (linearMatch && config.linear.apiKey) {
    try {
      const identifier = linearMatch[1];
      // Try simpler approach: search by identifier
      const resp = await fetch("https://api.linear.app/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": config.linear.apiKey },
        body: JSON.stringify({
          query: `{ issue(id: "${identifier}") { title url } }`,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.data?.issue?.title) {
          return { title: `${identifier} ${data.data.issue.title}`, source: "linear", url };
        }
      }
    } catch {}
    return { title: linearMatch[1], source: "linear", url };
  }

  // GitHub issue/PR
  const ghIssue = url.match(GITHUB_ISSUE_RE);
  const ghPR = url.match(GITHUB_PR_RE);
  const ghMatch = ghIssue || ghPR;
  if (ghMatch && config.github.token) {
    try {
      const [, owner, repo, num] = ghMatch;
      const type = ghPR ? "pulls" : "issues";
      const resp = await fetch(`https://api.github.com/repos/${owner}/${repo}/${type}/${num}`, {
        headers: { "Authorization": `Bearer ${config.github.token}`, "Accept": "application/vnd.github+json" },
      });
      if (resp.ok) {
        const data = await resp.json();
        return { title: `#${num} ${data.title}`, source: "github", url };
      }
    } catch {}
    return { title: `#${ghMatch[3]}`, source: "github", url };
  }

  // Jira
  const jiraMatch = url.match(JIRA_RE);
  if (jiraMatch && config.jira.apiToken) {
    try {
      const [, domain, key] = jiraMatch;
      const auth = btoa(`${config.jira.email}:${config.jira.apiToken}`);
      const resp = await fetch(`https://${domain}.atlassian.net/rest/api/3/issue/${key}?fields=summary`, {
        headers: { "Authorization": `Basic ${auth}`, "Accept": "application/json" },
      });
      if (resp.ok) {
        const data = await resp.json();
        return { title: `${key} ${data.fields?.summary}`, source: "jira", url };
      }
    } catch {}
    return { title: jiraMatch[2], source: "jira", url };
  }

  // Notion
  const notionMatch = url.match(NOTION_RE);
  if (notionMatch && config.notion.apiKey) {
    try {
      const pageId = notionMatch[1];
      const formatted = `${pageId.slice(0,8)}-${pageId.slice(8,12)}-${pageId.slice(12,16)}-${pageId.slice(16,20)}-${pageId.slice(20)}`;
      const resp = await fetch(`https://api.notion.com/v1/pages/${formatted}`, {
        headers: { "Authorization": `Bearer ${config.notion.apiKey}`, "Notion-Version": "2022-06-28" },
      });
      if (resp.ok) {
        const data = await resp.json();
        const title = data.properties?.Name?.title?.[0]?.plain_text
          ?? data.properties?.Title?.title?.[0]?.plain_text
          ?? "Notion page";
        return { title, source: "notion", url };
      }
    } catch {}
    return { title: "Notion page", source: "notion", url };
  }

  // Unknown URL
  if (url.startsWith("http")) {
    return { title: url, source: "unknown", url };
  }

  return null;
}

/** Detect if text contains a supported URL */
export function detectUrl(text: string): string | null {
  const urlMatch = text.match(/(https?:\/\/[^\s]+)/);
  return urlMatch?.[1] ?? null;
}
