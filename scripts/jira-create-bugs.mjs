// Creates the bugs in a JSON file (see docs/crm/jira-bugs.json) as Jira issues, attaches their
// screenshots and links them to related tickets. Prints the payloads only, unless --create is given.
//   node scripts/jira-create-bugs.mjs docs/crm/jira-bugs.json [--create] [--only id,id] [--link SCRUM-123]
// Needs JIRA_EMAIL and JIRA_API_TOKEN (an Atlassian API token) in .env; JIRA_BASE_URL is optional.
// A bug whose summary already exists in the project is skipped, so reruns don't duplicate issues.
import fs from "node:fs";
import path from "node:path";
import "dotenv/config";

const [file] = process.argv.slice(2).filter((arg) => !arg.startsWith("--") && arg.endsWith(".json"));
const option = (flag) => {
  const index = process.argv.indexOf(flag);
  return index > 0 ? process.argv[index + 1] : undefined;
};
const create = process.argv.includes("--create");
const only = option("--only")?.split(",");
const extraLinks = option("--link")?.split(",") ?? [];
const config = JSON.parse(fs.readFileSync(file, "utf8"));
const baseUrl = process.env.JIRA_BASE_URL || "https://devsanketbenade.atlassian.net";
const auth = `Basic ${Buffer.from(`${process.env.JIRA_EMAIL}:${process.env.JIRA_API_TOKEN}`).toString("base64")}`;

// Jira issues, comments, attachments and links are never deleted from automation; the user does that.
async function jira(method, route, body, headers = {}) {
  if (method.toUpperCase() === "DELETE") {
    throw new Error(`Refusing ${method} ${route}: deleting anything in Jira is not allowed from automation.`);
  }
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: { authorization: auth, accept: "application/json", ...(body && !(body instanceof FormData) ? { "content-type": "application/json" } : {}), ...headers },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${route} -> HTTP ${response.status}: ${text.slice(0, 400)}`);
  }
  return text ? JSON.parse(text) : {};
}

// Atlassian Document Format helpers.
const text = (value, marks) => ({ type: "text", text: value, ...(marks ? { marks } : {}) });
const paragraph = (...content) => ({ type: "paragraph", content });
const heading = (value) => ({ type: "heading", attrs: { level: 3 }, content: [text(value)] });
const orderedList = (items) => ({
  type: "orderedList",
  content: items.map((item) => ({ type: "listItem", content: [paragraph(text(item))] }))
});

function description(bug) {
  return {
    type: "doc",
    version: 1,
    content: [
      heading("Environment"),
      paragraph(text(config.environment)),
      heading("Steps to reproduce"),
      orderedList(bug.steps),
      heading("Expected result"),
      paragraph(text(bug.expected)),
      heading("Actual result"),
      paragraph(text(bug.actual)),
      ...(bug.notes ? [heading("Notes"), paragraph(text(bug.notes))] : []),
      ...(bug.evidence.length ? [paragraph(text(`Screenshots attached: ${bug.evidence.map((item) => path.basename(item)).join(", ")}`, [{ type: "em" }]))] : [])
    ]
  };
}

const bugs = config.bugs.filter((bug) => !only || only.includes(bug.id));
if (!create) {
  for (const bug of bugs) {
    console.log(`--- ${bug.id}${bug.pendingRepro ? " (not reproducible on retest)" : ""}\n${bug.summary}\npriority ${bug.priority}; links ${[...bug.links, ...extraLinks].join(", ") || "none"}; evidence ${bug.evidence.join(", ") || "none"}`);
  }
  console.log("\nDry run. Add --create to create these issues.");
  process.exit(0);
}
if (!process.env.JIRA_EMAIL || !process.env.JIRA_API_TOKEN) {
  throw new Error("Set JIRA_EMAIL and JIRA_API_TOKEN in .env (create a token at https://id.atlassian.com/manage-profile/security/api-tokens).");
}

const issueTypes = (await jira("GET", `/rest/api/3/issue/createmeta/${config.project}/issuetypes`)).issueTypes ?? [];
const bugType = issueTypes.find((type) => type.name === "Bug") ?? issueTypes.find((type) => !type.subtask);
console.log(`Issue type: ${bugType.name}`);

for (const bug of bugs) {
  const jql = `project = ${config.project} AND summary ~ "\\"${bug.summary.replace(/[[\]"]/g, " ").trim()}\\""`;
  const existing = (await jira("POST", "/rest/api/3/search/jql", { jql, fields: ["summary"], maxResults: 5 })).issues ?? [];
  const match = existing.find((issue) => issue.fields.summary === bug.summary);
  if (match) {
    console.log(`${bug.id}: already exists as ${match.key}, skipped.`);
    continue;
  }
  const fields = {
    project: { key: config.project },
    issuetype: { id: bugType.id },
    summary: bug.summary,
    description: description(bug),
    labels: config.labels,
    priority: { name: bug.priority }
  };
  let created;
  try {
    created = await jira("POST", "/rest/api/3/issue", { fields });
  } catch (error) {
    // Some projects don't show the priority field on their create screen.
    if (!String(error).includes("priority")) throw error;
    delete fields.priority;
    created = await jira("POST", "/rest/api/3/issue", { fields });
  }
  console.log(`${bug.id}: created ${created.key} ${baseUrl}/browse/${created.key}`);
  for (const item of bug.evidence) {
    const form = new FormData();
    form.append("file", new Blob([fs.readFileSync(item)]), path.basename(item));
    await jira("POST", `/rest/api/3/issue/${created.key}/attachments`, form, { "X-Atlassian-Token": "no-check" });
    console.log(`  attached ${path.basename(item)}`);
  }
  for (const key of [...bug.links, ...extraLinks]) {
    await jira("POST", "/rest/api/3/issueLink", { type: { name: "Relates" }, inwardIssue: { key: created.key }, outwardIssue: { key } });
    console.log(`  linked to ${key}`);
  }
}
