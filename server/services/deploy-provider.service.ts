import { BaseService } from "../lib/base-service";
import { logger } from "../lib/logger";
import { getErrorMessage } from "../lib/errors";

export type DeployProvider = "netlify" | "railway";
export type DeployStatus = "pending" | "uploading" | "building" | "deploying" | "live" | "failed";

export interface DeploySettings {
  provider: DeployProvider;
  apiToken: string;
  defaultProjectName?: string;
}

export interface DeployResult {
  deployId: string;
  provider: DeployProvider;
  status: DeployStatus;
  url?: string;
  siteId?: string;
  error?: string;
  logs: string[];
}

export interface DeployFile {
  path: string;
  content: string;
}

export interface DeployLogEntry {
  timestamp: string;
  message: string;
  level: "info" | "warning" | "error";
}

export interface DeployAnalytics {
  provider: DeployProvider;
  siteId: string;
  siteName?: string;
  lastDeployTime?: string;
  deployDuration?: number;
  currentStatus: DeployStatus;
  siteUrl?: string;
  totalDeploys?: number;
  bandwidth?: { used: number; limit: number; unit: string };
  formSubmissions?: number;
}

export interface ServiceStatus {
  provider: DeployProvider;
  healthy: boolean;
  status: DeployStatus;
  url?: string;
  siteId?: string;
  lastChecked: string;
  deployCount?: number;
  latestDeployId?: string;
}

interface DeployProviderInterface {
  deploy(
    files: DeployFile[],
    projectName: string,
    apiToken: string,
    onProgress: (status: DeployStatus, message: string) => void
  ): Promise<DeployResult>;

  getStatus(deployId: string, apiToken: string): Promise<DeployResult>;

  teardown(siteId: string, apiToken: string): Promise<boolean>;

  getDeployLogs(deployId: string, apiToken: string): Promise<DeployLogEntry[]>;

  getSiteAnalytics(siteId: string, apiToken: string): Promise<DeployAnalytics>;

  getServiceStatus(siteId: string, apiToken: string): Promise<ServiceStatus>;
}

class NetlifyProvider implements DeployProviderInterface {
  private readonly apiBase = "https://api.netlify.com/api/v1";

  async deploy(
    files: DeployFile[],
    projectName: string,
    apiToken: string,
    onProgress: (status: DeployStatus, message: string) => void
  ): Promise<DeployResult> {
    const logs: string[] = [];
    const addLog = (msg: string) => { logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`); };

    try {
      onProgress("uploading", "Creating Netlify site...");
      addLog("Creating Netlify site...");

      const siteName = projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 63);

      const siteRes = await fetch(`${this.apiBase}/sites`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: siteName }),
      });

      if (!siteRes.ok) {
        const errText = await siteRes.text();
        if (siteRes.status === 422 && errText.includes("name already exists")) {
          addLog("Site name taken, creating with auto-generated name...");
          const autoRes = await fetch(`${this.apiBase}/sites`, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({}),
          });
          if (!autoRes.ok) {
            throw new Error(`Failed to create site: ${await autoRes.text()}`);
          }
          var site = await autoRes.json();
        } else {
          throw new Error(`Failed to create site: ${errText}`);
        }
      } else {
        var site = await siteRes.json();
      }

      addLog(`Site created: ${site.name} (${site.id})`);
      onProgress("uploading", "Preparing files for deployment...");

      const fileHashes: Record<string, string> = {};
      const fileContents: Record<string, string> = {};

      for (const file of files) {
        const normalizedPath = "/" + file.path.replace(/^\/+/, "");
        const hash = await this.sha1(file.content);
        fileHashes[normalizedPath] = hash;
        fileContents[hash] = file.content;
      }

      addLog(`Uploading ${files.length} files...`);
      onProgress("deploying", `Uploading ${files.length} files...`);

      const deployRes = await fetch(`${this.apiBase}/sites/${site.id}/deploys`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          files: fileHashes,
        }),
      });

      if (!deployRes.ok) {
        throw new Error(`Failed to create deploy: ${await deployRes.text()}`);
      }

      const deploy = await deployRes.json();
      addLog(`Deploy created: ${deploy.id}`);

      const requiredFiles = deploy.required || [];
      for (const hash of requiredFiles) {
        const content = fileContents[hash];
        if (content) {
          const uploadRes = await fetch(
            `${this.apiBase}/deploys/${deploy.id}/files/${hash}`,
            {
              method: "PUT",
              headers: {
                "Authorization": `Bearer ${apiToken}`,
                "Content-Type": "application/octet-stream",
              },
              body: content,
            }
          );
          if (!uploadRes.ok) {
            logger.warn("File upload failed for hash", { hash });
          }
        }
      }

      addLog("All files uploaded");
      onProgress("live", "Deployment complete!");
      addLog(`Site URL: ${deploy.ssl_url || deploy.url || `https://${site.name}.netlify.app`}`);

      return {
        deployId: deploy.id,
        provider: "netlify",
        status: "live",
        url: deploy.ssl_url || deploy.url || `https://${site.name}.netlify.app`,
        siteId: site.id,
        logs,
      };
    } catch (error: unknown) {
      const msg = getErrorMessage(error);
      addLog(`Error: ${msg}`);
      onProgress("failed", msg);
      return {
        deployId: "",
        provider: "netlify",
        status: "failed",
        error: msg,
        logs,
      };
    }
  }

  async getStatus(deployId: string, apiToken: string): Promise<DeployResult> {
    const res = await fetch(`${this.apiBase}/deploys/${deployId}`, {
      headers: { "Authorization": `Bearer ${apiToken}` },
    });

    if (!res.ok) {
      return { deployId, provider: "netlify", status: "failed", error: "Could not fetch status", logs: [] };
    }

    const deploy = await res.json();
    const statusMap: Record<string, DeployStatus> = {
      "new": "pending",
      "uploading": "uploading",
      "uploaded": "building",
      "building": "building",
      "ready": "live",
      "error": "failed",
    };

    return {
      deployId,
      provider: "netlify",
      status: statusMap[deploy.state] || "pending",
      url: deploy.ssl_url || deploy.url,
      siteId: deploy.site_id,
      logs: [],
    };
  }

  async teardown(siteId: string, apiToken: string): Promise<boolean> {
    const res = await fetch(`${this.apiBase}/sites/${siteId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${apiToken}` },
    });
    return res.ok;
  }

  async getDeployLogs(deployId: string, apiToken: string): Promise<DeployLogEntry[]> {
    try {
      const [deployRes, logRes] = await Promise.all([
        fetch(`${this.apiBase}/deploys/${deployId}`, {
          headers: { "Authorization": `Bearer ${apiToken}` },
        }),
        fetch(`${this.apiBase}/deploys/${deployId}/log`, {
          headers: { "Authorization": `Bearer ${apiToken}` },
        }),
      ]);

      const entries: DeployLogEntry[] = [];

      if (logRes.ok) {
        const logText = await logRes.text();
        const lines = logText.split("\n").filter((l: string) => l.trim());
        for (const line of lines) {
          const isError = /error|fail|ERR!/i.test(line);
          const isWarning = /warn|WARN/i.test(line);
          entries.push({
            timestamp: new Date().toISOString(),
            message: line,
            level: isError ? "error" : isWarning ? "warning" : "info",
          });
        }
      }

      if (deployRes.ok) {
        const deploy = await deployRes.json();
        if (deploy.created_at) {
          entries.unshift({ timestamp: deploy.created_at, message: `Deploy started (${deploy.id?.slice(0, 8)})`, level: "info" });
        }
        if (deploy.state === "ready" && deploy.published_at) {
          entries.push({ timestamp: deploy.published_at, message: "Deploy published successfully", level: "info" });
        }
        if (deploy.state === "error") {
          entries.push({ timestamp: deploy.updated_at || deploy.created_at, message: `Deploy failed: ${deploy.error_message || "Unknown error"}`, level: "error" });
        }
        if (deploy.summary?.messages) {
          for (const msg of deploy.summary.messages) {
            entries.push({ timestamp: deploy.created_at, message: msg.title || msg.description || String(msg), level: "info" });
          }
        }

        if (deploy.site_id) {
          try {
            const fnRes = await fetch(`${this.apiBase}/sites/${deploy.site_id}/functions`, {
              headers: { "Authorization": `Bearer ${apiToken}` },
            });
            if (fnRes.ok) {
              const functions: any[] = await fnRes.json();
              if (functions.length > 0) {
                entries.push({ timestamp: deploy.published_at || deploy.created_at, message: `${functions.length} function(s) deployed`, level: "info" });
                for (const fn of functions.slice(0, 10)) {
                  entries.push({
                    timestamp: deploy.published_at || deploy.created_at,
                    message: `Function: ${fn.id || fn.name} (${fn.runtime || "unknown"})`,
                    level: "info",
                  });
                }
              }

              const fnLogRes = await fetch(`${this.apiBase}/sites/${deploy.site_id}/function-logs?log_type=request`, {
                headers: { "Authorization": `Bearer ${apiToken}` },
              });
              if (fnLogRes.ok) {
                const fnLogs: any[] = await fnLogRes.json();
                for (const log of fnLogs.slice(0, 30)) {
                  const isErr = log.level === "error" || (log.message && /error|exception|fail/i.test(log.message));
                  entries.push({
                    timestamp: log.ts || log.created_at || new Date().toISOString(),
                    message: `[fn] ${log.function_name || "unknown"}: ${log.message || log.request_id || "invocation"}`,
                    level: isErr ? "error" : "info",
                  });
                }
              }
            }
          } catch (err) {
            console.warn("[deploy] Netlify function log fetch failed (non-blocking)", err);
          }
        }
      }

      return entries;
    } catch {
      return [];
    }
  }

  async getSiteAnalytics(siteId: string, apiToken: string): Promise<DeployAnalytics> {
    try {
      const [siteRes, deploysRes, formsRes] = await Promise.all([
        fetch(`${this.apiBase}/sites/${siteId}`, {
          headers: { "Authorization": `Bearer ${apiToken}` },
        }),
        fetch(`${this.apiBase}/sites/${siteId}/deploys?per_page=100`, {
          headers: { "Authorization": `Bearer ${apiToken}` },
        }),
        fetch(`${this.apiBase}/sites/${siteId}/forms`, {
          headers: { "Authorization": `Bearer ${apiToken}` },
        }).catch(() => null),
      ]);

      const site = siteRes.ok ? await siteRes.json() : null;
      const deploys: any[] = deploysRes.ok ? await deploysRes.json() : [];
      const forms: any[] = formsRes && formsRes.ok ? await formsRes.json() : [];
      const latest = deploys[0];

      let deployDuration: number | undefined;
      if (latest?.created_at && latest?.published_at) {
        deployDuration = Math.round((new Date(latest.published_at).getTime() - new Date(latest.created_at).getTime()) / 1000);
      }

      const statusMap: Record<string, DeployStatus> = {
        "new": "pending", "uploading": "uploading", "uploaded": "building",
        "building": "building", "ready": "live", "error": "failed",
      };

      let bandwidth: DeployAnalytics["bandwidth"] | undefined;
      if (site?.account_slug) {
        try {
          const bwRes = await fetch(`${this.apiBase}/accounts/${site.account_slug}/bandwidth`, {
            headers: { "Authorization": `Bearer ${apiToken}` },
          });
          if (bwRes.ok) {
            const bw = await bwRes.json();
            bandwidth = {
              used: Math.round((bw.used || 0) / (1024 * 1024 * 1024) * 100) / 100,
              limit: Math.round((bw.included || 100 * 1024 * 1024 * 1024) / (1024 * 1024 * 1024)),
              unit: "GB",
            };
          }
        } catch (err) {
          console.warn("[deploy] Netlify bandwidth fetch failed (non-blocking)", err);
        }
      }

      const totalFormSubmissions = forms.reduce((sum: number, f: any) => sum + (f.submission_count || 0), 0);

      return {
        provider: "netlify",
        siteId,
        siteName: site?.name,
        lastDeployTime: latest?.created_at,
        deployDuration,
        currentStatus: latest ? (statusMap[latest.state] || "pending") : "pending",
        siteUrl: site?.ssl_url || site?.url,
        totalDeploys: deploys.length,
        bandwidth,
        formSubmissions: totalFormSubmissions > 0 ? totalFormSubmissions : undefined,
      };
    } catch {
      return { provider: "netlify", siteId, currentStatus: "failed" };
    }
  }

  async getServiceStatus(siteId: string, apiToken: string): Promise<ServiceStatus> {
    try {
      const res = await fetch(`${this.apiBase}/sites/${siteId}`, {
        headers: { "Authorization": `Bearer ${apiToken}` },
      });
      if (!res.ok) {
        return { provider: "netlify", healthy: false, status: "failed", siteId, lastChecked: new Date().toISOString() };
      }
      const site = await res.json();
      const isLive = site.published_deploy?.state === "ready";
      return {
        provider: "netlify",
        healthy: isLive,
        status: isLive ? "live" : "pending",
        url: site.ssl_url || site.url,
        siteId,
        lastChecked: new Date().toISOString(),
        deployCount: site.deploy_count,
        latestDeployId: site.published_deploy?.id,
      };
    } catch {
      return { provider: "netlify", healthy: false, status: "failed", siteId, lastChecked: new Date().toISOString() };
    }
  }

  private async sha1(content: string): Promise<string> {
    const crypto = await import("crypto");
    return crypto.createHash("sha1").update(content).digest("hex");
  }
}

class RailwayProvider implements DeployProviderInterface {
  private readonly apiBase = "https://backboard.railway.app/graphql/v2";

  async deploy(
    files: DeployFile[],
    projectName: string,
    apiToken: string,
    onProgress: (status: DeployStatus, message: string) => void
  ): Promise<DeployResult> {
    const logs: string[] = [];
    const addLog = (msg: string) => { logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`); };

    try {
      onProgress("uploading", "Creating Railway project...");
      addLog("Creating Railway project...");

      const projectRes = await this.gql(apiToken, `
        mutation($name: String!) {
          projectCreate(input: { name: $name }) {
            id
            name
          }
        }
      `, { name: projectName });

      if (projectRes.errors) {
        throw new Error(projectRes.errors[0]?.message || "Failed to create project");
      }

      const project = projectRes.data.projectCreate;
      addLog(`Project created: ${project.name} (${project.id})`);

      onProgress("uploading", "Setting up service...");
      addLog("Creating service...");

      const envRes = await this.gql(apiToken, `
        query($projectId: String!) {
          project(id: $projectId) {
            environments {
              edges {
                node { id name }
              }
            }
          }
        }
      `, { projectId: project.id });

      const envId = envRes.data?.project?.environments?.edges?.[0]?.node?.id;
      if (!envId) {
        throw new Error("No environment found for Railway project");
      }

      const serviceRes = await this.gql(apiToken, `
        mutation($projectId: String!, $name: String!, $environmentId: String!) {
          serviceCreate(input: { projectId: $projectId, name: $name, source: { repo: null } }) {
            id
            name
          }
        }
      `, { projectId: project.id, name: projectName, environmentId: envId });

      if (serviceRes.errors) {
        addLog(`Service creation note: ${serviceRes.errors[0]?.message}`);
      }

      onProgress("deploying", "Railway project created. Connect your code via the Railway dashboard to complete deployment.");
      addLog("Railway project created and configured.");
      addLog("Next step: Connect your GitHub repo or use Railway CLI to push code.");

      const projectUrl = `https://railway.app/project/${project.id}`;
      addLog(`Dashboard: ${projectUrl}`);

      return {
        deployId: project.id,
        provider: "railway",
        status: "deploying",
        url: projectUrl,
        siteId: project.id,
        logs,
      };
    } catch (error: unknown) {
      const msg = getErrorMessage(error);
      addLog(`Error: ${msg}`);
      onProgress("failed", msg);
      return {
        deployId: "",
        provider: "railway",
        status: "failed",
        error: msg,
        logs,
      };
    }
  }

  async getStatus(deployId: string, apiToken: string): Promise<DeployResult> {
    try {
      const res = await this.gql(apiToken, `
        query($id: String!) {
          project(id: $id) {
            id
            name
            deployments(first: 1) {
              edges {
                node {
                  id
                  status
                  staticUrl
                }
              }
            }
          }
        }
      `, { id: deployId });

      if (res.errors) {
        return { deployId, provider: "railway", status: "failed", error: res.errors[0]?.message, logs: [] };
      }

      const deployment = res.data?.project?.deployments?.edges?.[0]?.node;
      const statusMap: Record<string, DeployStatus> = {
        "BUILDING": "building",
        "DEPLOYING": "deploying",
        "SUCCESS": "live",
        "FAILED": "failed",
        "CRASHED": "failed",
      };

      return {
        deployId,
        provider: "railway",
        status: deployment ? (statusMap[deployment.status] || "pending") : "pending",
        url: deployment?.staticUrl ? `https://${deployment.staticUrl}` : `https://railway.app/project/${deployId}`,
        siteId: deployId,
        logs: [],
      };
    } catch {
      return { deployId, provider: "railway", status: "failed", error: "Could not fetch status", logs: [] };
    }
  }

  async teardown(siteId: string, apiToken: string): Promise<boolean> {
    try {
      const res = await this.gql(apiToken, `
        mutation($id: String!) {
          projectDelete(id: $id)
        }
      `, { id: siteId });
      return !res.errors;
    } catch {
      return false;
    }
  }

  async getDeployLogs(deployId: string, apiToken: string): Promise<DeployLogEntry[]> {
    try {
      const deploymentsRes = await this.gql(apiToken, `
        query($id: String!) {
          project(id: $id) {
            deployments(first: 10) {
              edges {
                node {
                  id
                  status
                  createdAt
                  updatedAt
                }
              }
            }
          }
        }
      `, { id: deployId });

      if (deploymentsRes.errors) return [];

      const deployments = deploymentsRes.data?.project?.deployments?.edges || [];
      const entries: DeployLogEntry[] = [];

      for (const edge of deployments) {
        const d = edge.node;
        entries.push({
          timestamp: d.createdAt || new Date().toISOString(),
          message: `Deploy ${d.id?.slice(0, 8)} started`,
          level: "info",
        });

        if (d.status === "SUCCESS") {
          entries.push({
            timestamp: d.updatedAt || d.createdAt,
            message: `Deploy ${d.id?.slice(0, 8)} completed successfully`,
            level: "info",
          });
        } else if (d.status === "FAILED" || d.status === "CRASHED") {
          entries.push({
            timestamp: d.updatedAt || d.createdAt,
            message: `Deploy ${d.id?.slice(0, 8)} ${d.status.toLowerCase()}`,
            level: "error",
          });
        } else if (d.status) {
          entries.push({
            timestamp: d.updatedAt || d.createdAt,
            message: `Deploy ${d.id?.slice(0, 8)} status: ${d.status}`,
            level: "info",
          });
        }

        try {
          const buildRes = await this.gql(apiToken, `
            query($deploymentId: String!) {
              deploymentLogs(deploymentId: $deploymentId, limit: 50) {
                timestamp
                message
                severity
              }
            }
          `, { deploymentId: d.id });

          if (!buildRes.errors && buildRes.data?.deploymentLogs) {
            for (const log of buildRes.data.deploymentLogs) {
              entries.push({
                timestamp: log.timestamp || d.createdAt,
                message: log.message,
                level: log.severity === "error" ? "error" : log.severity === "warn" ? "warning" : "info",
              });
            }
          }
        } catch (err) {
          console.warn("[deploy] Railway deployment log fetch failed (non-blocking)", err);
        }
      }

      entries.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      return entries;
    } catch {
      return [];
    }
  }

  async getSiteAnalytics(siteId: string, apiToken: string): Promise<DeployAnalytics> {
    try {
      const res = await this.gql(apiToken, `
        query($id: String!) {
          project(id: $id) {
            id
            name
            deployments(first: 100) {
              edges {
                node {
                  id
                  status
                  createdAt
                  updatedAt
                  staticUrl
                }
              }
            }
          }
        }
      `, { id: siteId });

      if (res.errors) {
        return { provider: "railway", siteId, currentStatus: "failed" };
      }

      const project = res.data?.project;
      const allDeploys = project?.deployments?.edges || [];
      const latest = allDeploys[0]?.node;

      const statusMap: Record<string, DeployStatus> = {
        "BUILDING": "building", "DEPLOYING": "deploying", "SUCCESS": "live",
        "FAILED": "failed", "CRASHED": "failed",
      };

      let deployDuration: number | undefined;
      if (latest?.createdAt && latest?.updatedAt) {
        deployDuration = Math.round((new Date(latest.updatedAt).getTime() - new Date(latest.createdAt).getTime()) / 1000);
      }

      return {
        provider: "railway",
        siteId,
        siteName: project?.name,
        lastDeployTime: latest?.createdAt,
        deployDuration,
        currentStatus: latest ? (statusMap[latest.status] || "pending") : "pending",
        siteUrl: latest?.staticUrl ? `https://${latest.staticUrl}` : `https://railway.app/project/${siteId}`,
        totalDeploys: allDeploys.length,
      };
    } catch {
      return { provider: "railway", siteId, currentStatus: "failed" };
    }
  }

  async getServiceStatus(siteId: string, apiToken: string): Promise<ServiceStatus> {
    try {
      const res = await this.gql(apiToken, `
        query($id: String!) {
          project(id: $id) {
            id
            name
            deployments(first: 1) {
              edges {
                node {
                  id
                  status
                  staticUrl
                }
              }
            }
          }
        }
      `, { id: siteId });

      if (res.errors) {
        return { provider: "railway", healthy: false, status: "failed", siteId, lastChecked: new Date().toISOString() };
      }

      const latest = res.data?.project?.deployments?.edges?.[0]?.node;
      const isLive = latest?.status === "SUCCESS";
      return {
        provider: "railway",
        healthy: isLive,
        status: isLive ? "live" : latest?.status === "FAILED" ? "failed" : "pending",
        url: latest?.staticUrl ? `https://${latest.staticUrl}` : `https://railway.app/project/${siteId}`,
        siteId,
        lastChecked: new Date().toISOString(),
        latestDeployId: latest?.id,
      };
    } catch {
      return { provider: "railway", healthy: false, status: "failed", siteId, lastChecked: new Date().toISOString() };
    }
  }

  private async gql(token: string, query: string, variables: Record<string, any> = {}): Promise<any> {
    const res = await fetch(this.apiBase, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
    });
    return res.json();
  }
}

class DeployProviderService extends BaseService {
  private providers: Map<DeployProvider, DeployProviderInterface> = new Map();
  private deploySettings: Map<string, DeploySettings> = new Map();
  private activeDeployments: Map<string, DeployResult> = new Map();

  constructor() {
    super("DeployProviderService");
    this.providers.set("netlify", new NetlifyProvider());
    this.providers.set("railway", new RailwayProvider());
  }

  getProvider(name: DeployProvider): DeployProviderInterface | undefined {
    return this.providers.get(name);
  }

  getSupportedProviders(): { id: DeployProvider; name: string; description: string; type: string }[] {
    return [
      {
        id: "netlify",
        name: "Netlify",
        description: "Deploy static and frontend projects instantly",
        type: "static",
      },
      {
        id: "railway",
        name: "Railway",
        description: "Deploy full-stack apps with databases and services",
        type: "fullstack",
      },
    ];
  }

  setSettings(projectId: string, settings: DeploySettings): void {
    this.deploySettings.set(projectId, settings);
  }

  getSettings(projectId: string): DeploySettings | undefined {
    return this.deploySettings.get(projectId);
  }

  async deploy(
    projectId: string,
    files: DeployFile[],
    projectName: string,
    provider: DeployProvider,
    apiToken: string,
    onProgress?: (status: DeployStatus, message: string) => void
  ): Promise<DeployResult> {
    const providerImpl = this.providers.get(provider);
    if (!providerImpl) {
      throw new Error(`Unknown deploy provider: ${provider}`);
    }

    const progressFn = onProgress || (() => {});

    const result = await providerImpl.deploy(files, projectName, apiToken, progressFn);
    this.activeDeployments.set(`${projectId}-${result.deployId}`, result);
    return result;
  }

  async getDeployStatus(provider: DeployProvider, deployId: string, apiToken: string): Promise<DeployResult> {
    const providerImpl = this.providers.get(provider);
    if (!providerImpl) {
      throw new Error(`Unknown deploy provider: ${provider}`);
    }
    return providerImpl.getStatus(deployId, apiToken);
  }

  async teardown(provider: DeployProvider, siteId: string, apiToken: string): Promise<boolean> {
    const providerImpl = this.providers.get(provider);
    if (!providerImpl) {
      throw new Error(`Unknown deploy provider: ${provider}`);
    }
    return providerImpl.teardown(siteId, apiToken);
  }

  async getDeployLogs(provider: DeployProvider, deployId: string, apiToken: string): Promise<DeployLogEntry[]> {
    const providerImpl = this.providers.get(provider);
    if (!providerImpl) {
      throw new Error(`Unknown deploy provider: ${provider}`);
    }
    return providerImpl.getDeployLogs(deployId, apiToken);
  }

  async getSiteAnalytics(provider: DeployProvider, siteId: string, apiToken: string): Promise<DeployAnalytics> {
    const providerImpl = this.providers.get(provider);
    if (!providerImpl) {
      throw new Error(`Unknown deploy provider: ${provider}`);
    }
    return providerImpl.getSiteAnalytics(siteId, apiToken);
  }

  async getServiceStatus(provider: DeployProvider, siteId: string, apiToken: string): Promise<ServiceStatus> {
    const providerImpl = this.providers.get(provider);
    if (!providerImpl) {
      throw new Error(`Unknown deploy provider: ${provider}`);
    }
    return providerImpl.getServiceStatus(siteId, apiToken);
  }

  destroy(): void {
    this.deploySettings.clear();
    this.activeDeployments.clear();
    this.log("DeployProviderService destroyed");
  }
}

export const deployProviderService = new DeployProviderService();
