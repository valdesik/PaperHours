/**
 * External service integrations for PaperHours.
 * Each integration fetches tasks/issues that can be linked to time entries.
 */

// ---- Config ----

export interface IntegrationConfig {
  linear: { enabled: boolean; apiKey: string; teamId: string };
  github: { enabled: boolean; token: string; owner: string; repo: string };
  jira: { enabled: boolean; email: string; apiToken: string; domain: string; projectKey: string };
  notion: { enabled: boolean; apiKey: string; databaseId: string };
  slack: { enabled: boolean; botToken: string; channelId: string };
  telegram: { enabled: boolean; botToken: string; chatId: string };
}

export function loadIntegrationConfig(): IntegrationConfig {
  try {
    const stored = localStorage.getItem("integrationConfig");
    if (stored) return JSON.parse(stored);
  } catch {}
  return {
    linear: { enabled: false, apiKey: "", teamId: "" },
    github: { enabled: false, token: "", owner: "", repo: "" },
    jira: { enabled: false, email: "", apiToken: "", domain: "", projectKey: "" },
    notion: { enabled: false, apiKey: "", databaseId: "" },
    slack: { enabled: false, botToken: "", channelId: "" },
    telegram: { enabled: false, botToken: "", chatId: "" },
  };
}

export function saveIntegrationConfig(config: IntegrationConfig) {
  localStorage.setItem("integrationConfig", JSON.stringify(config));
}

// ---- Common types ----

export interface ExternalTask {
  id: string;
  title: string;
  url: string;
  status?: string;
  labels?: string[];
  source: "linear" | "github" | "jira" | "notion";
}

// ---- Linear ----

export async function fetchLinearIssues(apiKey: string, teamId: string): Promise<ExternalTask[]> {
  // Use GraphQL variables to prevent injection
  const query = `query($teamId: String!) {
    issues(filter: { team: { id: { eq: $teamId } }, state: { type: { nin: ["canceled", "completed"] } } }, first: 50) {
      nodes { id title url state { name } labels { nodes { name } } }
    }
  }`;

  const resp = await fetch("https://api.linear.app/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": apiKey },
    body: JSON.stringify({ query, variables: { teamId } }),
  });

  if (!resp.ok) throw new Error(`Linear API: ${resp.status}`);
  const data = await resp.json();

  return (data.data?.issues?.nodes ?? []).map((n: any) => ({
    id: n.id,
    title: n.title,
    url: n.url,
    status: n.state?.name,
    labels: n.labels?.nodes?.map((l: any) => l.name),
    source: "linear" as const,
  }));
}

// ---- GitHub ----

const SAFE_SLUG = /^[a-zA-Z0-9._-]+$/;

export async function fetchGitHubIssues(token: string, owner: string, repo: string): Promise<ExternalTask[]> {
  if (!SAFE_SLUG.test(owner) || !SAFE_SLUG.test(repo)) throw new Error("Invalid owner/repo format");
  const resp = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues?state=open&per_page=50`, {
    headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" },
  });

  if (!resp.ok) throw new Error(`GitHub API: ${resp.status}`);
  const issues = await resp.json();

  return issues
    .filter((i: any) => !i.pull_request)
    .map((i: any) => ({
      id: String(i.number),
      title: `#${i.number} ${i.title}`,
      url: i.html_url,
      status: i.state,
      labels: i.labels?.map((l: any) => l.name),
      source: "github" as const,
    }));
}

export async function fetchGitHubCommits(token: string, owner: string, repo: string, since?: string): Promise<ExternalTask[]> {
  const sinceParam = since ? `&since=${since}` : "";
  const resp = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=50${sinceParam}`, {
    headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" },
  });

  if (!resp.ok) throw new Error(`GitHub API: ${resp.status}`);
  const commits = await resp.json();

  return commits.map((c: any) => ({
    id: c.sha.substring(0, 7),
    title: c.commit.message.split("\n")[0],
    url: c.html_url,
    status: "committed",
    source: "github" as const,
  }));
}

// ---- Jira ----

const SAFE_DOMAIN = /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export async function fetchJiraIssues(email: string, apiToken: string, domain: string, projectKey: string): Promise<ExternalTask[]> {
  if (!SAFE_DOMAIN.test(domain)) throw new Error("Invalid Jira domain format");
  if (!SAFE_SLUG.test(projectKey)) throw new Error("Invalid project key format");
  const auth = btoa(`${email}:${apiToken}`);
  const jql = encodeURIComponent(`project = ${projectKey} AND status != Done ORDER BY updated DESC`);

  const resp = await fetch(`https://${domain}/rest/api/3/search?jql=${jql}&maxResults=50&fields=summary,status,labels`, {
    headers: { "Authorization": `Basic ${auth}`, "Accept": "application/json" },
  });

  if (!resp.ok) throw new Error(`Jira API: ${resp.status}`);
  const data = await resp.json();

  return (data.issues ?? []).map((i: any) => ({
    id: i.key,
    title: `${i.key} ${i.fields.summary}`,
    url: `https://${domain}/browse/${i.key}`,
    status: i.fields.status?.name,
    labels: i.fields.labels,
    source: "jira" as const,
  }));
}

// ---- Notion ----

export async function fetchNotionTasks(apiKey: string, databaseId: string): Promise<ExternalTask[]> {
  const resp = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Notion-Version": "2022-06-28",
    },
    body: JSON.stringify({
      filter: { property: "Status", status: { does_not_equal: "Done" } },
      page_size: 50,
    }),
  });

  if (!resp.ok) throw new Error(`Notion API: ${resp.status}`);
  const data = await resp.json();

  return (data.results ?? []).map((p: any) => {
    const title = p.properties?.Name?.title?.[0]?.plain_text
      ?? p.properties?.Title?.title?.[0]?.plain_text
      ?? "Untitled";
    return {
      id: p.id,
      title,
      url: p.url,
      status: p.properties?.Status?.status?.name,
      source: "notion" as const,
    };
  });
}

// ---- Slack ----

/** Set Slack status when timer is running */
export async function setSlackStatus(botToken: string, text: string, emoji: string = ":clock1:"): Promise<void> {
  await fetch("https://slack.com/api/users.profile.set", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      profile: {
        status_text: text,
        status_emoji: emoji,
        status_expiration: 0,
      },
    }),
  });
}

export async function clearSlackStatus(botToken: string): Promise<void> {
  await setSlackStatus(botToken, "", "");
}

/** Post a message to Slack channel (e.g. daily summary) */
export async function postSlackMessage(botToken: string, channelId: string, text: string): Promise<void> {
  await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ channel: channelId, text }),
  });
}

// ---- Telegram ----

/** Send a message via Telegram bot */
export async function sendTelegramMessage(botToken: string, chatId: string, text: string): Promise<void> {
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "Markdown",
    }),
  });
}

/** Send daily timesheet summary to Telegram */
export async function sendTelegramDailySummary(
  botToken: string,
  chatId: string,
  hours: number,
  entries: { description: string; hours: number }[]
): Promise<void> {
  const lines = entries.map((e) => `• ${e.description} — ${e.hours}h`);
  const text = `*Daily Summary*\nTotal: ${hours}h\n\n${lines.join("\n")}`;
  await sendTelegramMessage(botToken, chatId, text);
}

// ---- Fetch all configured ----

export async function fetchAllTasks(): Promise<ExternalTask[]> {
  const config = loadIntegrationConfig();
  const tasks: ExternalTask[] = [];
  const errors: string[] = [];

  if (config.linear.enabled && config.linear.apiKey) {
    try { tasks.push(...await fetchLinearIssues(config.linear.apiKey, config.linear.teamId)); }
    catch (e) { errors.push(`Linear: ${e}`); }
  }

  if (config.github.enabled && config.github.token) {
    try { tasks.push(...await fetchGitHubIssues(config.github.token, config.github.owner, config.github.repo)); }
    catch (e) { errors.push(`GitHub: ${e}`); }
  }

  if (config.jira.enabled && config.jira.apiToken) {
    try { tasks.push(...await fetchJiraIssues(config.jira.email, config.jira.apiToken, config.jira.domain, config.jira.projectKey)); }
    catch (e) { errors.push(`Jira: ${e}`); }
  }

  if (config.notion.enabled && config.notion.apiKey) {
    try { tasks.push(...await fetchNotionTasks(config.notion.apiKey, config.notion.databaseId)); }
    catch (e) { errors.push(`Notion: ${e}`); }
  }

  if (errors.length > 0) console.warn("Integration errors:", errors);

  return tasks;
}

/** Notify integrations when timer starts/stops */
export async function notifyTimerStart(description: string): Promise<void> {
  const config = loadIntegrationConfig();
  if (config.slack.enabled && config.slack.botToken) {
    await setSlackStatus(config.slack.botToken, description || "Working...", ":clock1:").catch(() => {});
  }
}

export async function notifyTimerStop(): Promise<void> {
  const config = loadIntegrationConfig();
  if (config.slack.enabled && config.slack.botToken) {
    await clearSlackStatus(config.slack.botToken).catch(() => {});
  }
}

/** Send daily summary to configured channels */
export async function sendDailySummary(
  hours: number,
  entries: { description: string; hours: number }[]
): Promise<void> {
  const config = loadIntegrationConfig();

  if (config.slack.enabled && config.slack.botToken && config.slack.channelId) {
    const lines = entries.map((e) => `• ${e.description} — ${e.hours}h`);
    const text = `*Daily Summary* — ${hours}h total\n${lines.join("\n")}`;
    await postSlackMessage(config.slack.botToken, config.slack.channelId, text).catch(() => {});
  }

  if (config.telegram.enabled && config.telegram.botToken && config.telegram.chatId) {
    await sendTelegramDailySummary(config.telegram.botToken, config.telegram.chatId, hours, entries).catch(() => {});
  }
}
