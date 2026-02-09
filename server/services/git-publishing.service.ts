import { getErrorMessage } from "../lib/errors";
import logger from "../lib/logger";
import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

export type GitProvider = "github" | "gitlab" | "bitbucket";

export interface GitConfig {
  provider: GitProvider;
  token: string;
  owner?: string;
  repo?: string;
  branch?: string;
  autoPublish?: boolean;
}

export interface GitRepo {
  id: string;
  name: string;
  fullName: string;
  url: string;
  private: boolean;
  defaultBranch: string;
}

export interface GitPushResult {
  success: boolean;
  commitSha?: string;
  commitUrl?: string;
  error?: string;
}

interface GitUser {
  login: string;
  name?: string;
  avatarUrl?: string;
}

const SERVICE = "GitPublishingService";

async function apiRequest(url: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      ...options.headers,
    },
  });
  return response;
}

export class GitPublishingService extends BaseService {
  private static instance: GitPublishingService;
  static getInstance(): GitPublishingService {
    if (!GitPublishingService.instance) {
      GitPublishingService.instance = new GitPublishingService();
    }
    return GitPublishingService.instance;
  }

  private configs!: ManagedMap<string, GitConfig>;

  constructor() {
    super("GitPublishingService");
    this.configs = this.createManagedMap<string, GitConfig>({ maxSize: 100, strategy: "lru" });
    logger.info(`${SERVICE} initialized`);
  }

  destroy(): void {
    this.configs.clear();
  }

  setConfig(projectId: string, config: GitConfig) {
    this.configs.set(projectId, config);
  }

  getConfig(projectId: string): GitConfig | undefined {
    return this.configs.get(projectId);
  }

  removeConfig(projectId: string) {
    this.configs.delete(projectId);
  }

  async validateToken(provider: GitProvider, token: string): Promise<{ valid: boolean; user?: GitUser; error?: string }> {
    try {
      switch (provider) {
        case "github":
          return await this.validateGitHubToken(token);
        case "gitlab":
          return await this.validateGitLabToken(token);
        case "bitbucket":
          return await this.validateBitbucketToken(token);
        default:
          return { valid: false, error: "Unknown provider" };
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      logger.error(`${SERVICE} token validation failed`, { provider, error: msg });
      return { valid: false, error: msg };
    }
  }

  async listRepos(provider: GitProvider, token: string): Promise<GitRepo[]> {
    switch (provider) {
      case "github":
        return this.listGitHubRepos(token);
      case "gitlab":
        return this.listGitLabRepos(token);
      case "bitbucket":
        return this.listBitbucketRepos(token);
      default:
        return [];
    }
  }

  async createRepo(provider: GitProvider, token: string, name: string, isPrivate: boolean): Promise<GitRepo | null> {
    switch (provider) {
      case "github":
        return this.createGitHubRepo(token, name, isPrivate);
      case "gitlab":
        return this.createGitLabRepo(token, name, isPrivate);
      case "bitbucket":
        return this.createBitbucketRepo(token, name, isPrivate);
      default:
        return null;
    }
  }

  async pushFiles(
    provider: GitProvider,
    token: string,
    owner: string,
    repo: string,
    files: Array<{ path: string; content: string }>,
    commitMessage: string,
    branch?: string
  ): Promise<GitPushResult> {
    switch (provider) {
      case "github":
        return this.pushToGitHub(token, owner, repo, files, commitMessage, branch);
      case "gitlab":
        return this.pushToGitLab(token, owner, repo, files, commitMessage, branch);
      case "bitbucket":
        return this.pushToBitbucket(token, owner, repo, files, commitMessage, branch);
      default:
        return { success: false, error: "Unknown provider" };
    }
  }

  private async validateGitHubToken(token: string): Promise<{ valid: boolean; user?: GitUser; error?: string }> {
    const res = await apiRequest("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return { valid: false, error: "Invalid GitHub token" };
    const data = await res.json() as Record<string, unknown>;
    return {
      valid: true,
      user: { login: data.login as string, name: (data.name as string) || undefined, avatarUrl: (data.avatar_url as string) || undefined },
    };
  }

  private async validateGitLabToken(token: string): Promise<{ valid: boolean; user?: GitUser; error?: string }> {
    const res = await apiRequest("https://gitlab.com/api/v4/user", {
      headers: { "PRIVATE-TOKEN": token },
    });
    if (!res.ok) return { valid: false, error: "Invalid GitLab token" };
    const data = await res.json() as Record<string, unknown>;
    return {
      valid: true,
      user: { login: data.username as string, name: (data.name as string) || undefined, avatarUrl: (data.avatar_url as string) || undefined },
    };
  }

  private async validateBitbucketToken(token: string): Promise<{ valid: boolean; user?: GitUser; error?: string }> {
    const res = await apiRequest("https://api.bitbucket.org/2.0/user", {
      headers: { Authorization: this.bitbucketAuth(token) },
    });
    if (!res.ok) return { valid: false, error: "Invalid Bitbucket token" };
    const data = await res.json() as Record<string, unknown>;
    const links = data.links as Record<string, unknown> | undefined;
    const avatar = links?.avatar as Record<string, unknown> | undefined;
    return {
      valid: true,
      user: {
        login: data.username as string,
        name: (data.display_name as string) || undefined,
        avatarUrl: (avatar?.href as string) || undefined,
      },
    };
  }

  private bitbucketAuth(token: string): string {
    if (token.includes(":")) {
      return `Basic ${Buffer.from(token).toString("base64")}`;
    }
    return `Bearer ${token}`;
  }

  private async listGitHubRepos(token: string): Promise<GitRepo[]> {
    const res = await apiRequest("https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = await res.json() as Array<Record<string, unknown>>;
    return data.map((r) => ({
      id: String(r.id),
      name: r.name as string,
      fullName: r.full_name as string,
      url: r.html_url as string,
      private: r.private as boolean,
      defaultBranch: (r.default_branch as string) || "main",
    }));
  }

  private async listGitLabRepos(token: string): Promise<GitRepo[]> {
    const res = await apiRequest("https://gitlab.com/api/v4/projects?membership=true&per_page=100&order_by=updated_at&owned=true", {
      headers: { "PRIVATE-TOKEN": token },
    });
    if (!res.ok) return [];
    const data = await res.json() as Array<Record<string, unknown>>;
    return data.map((r) => ({
      id: String(r.id),
      name: r.name as string,
      fullName: r.path_with_namespace as string,
      url: r.web_url as string,
      private: (r.visibility as string) === "private",
      defaultBranch: (r.default_branch as string) || "main",
    }));
  }

  private async listBitbucketRepos(token: string): Promise<GitRepo[]> {
    const userRes = await apiRequest("https://api.bitbucket.org/2.0/user", {
      headers: { Authorization: this.bitbucketAuth(token) },
    });
    if (!userRes.ok) return [];
    const userData = await userRes.json() as Record<string, unknown>;
    const username = userData.username as string;

    const res = await apiRequest(`https://api.bitbucket.org/2.0/repositories/${username}?pagelen=100&sort=-updated_on`, {
      headers: { Authorization: this.bitbucketAuth(token) },
    });
    if (!res.ok) return [];
    const data = await res.json() as Record<string, unknown>;
    const values = (data.values as Array<Record<string, unknown>>) || [];
    return values.map((r) => ({
      id: r.uuid as string,
      name: r.name as string,
      fullName: r.full_name as string,
      url: (((r.links as Record<string, unknown>)?.html as Record<string, unknown>)?.href as string) || "",
      private: r.is_private as boolean,
      defaultBranch: (((r.mainbranch as Record<string, unknown>)?.name as string) || "main"),
    }));
  }

  private async createGitHubRepo(token: string, name: string, isPrivate: boolean): Promise<GitRepo | null> {
    const res = await apiRequest("https://api.github.com/user/repos", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, private: isPrivate, auto_init: true }),
    });
    if (!res.ok) {
      const err = await res.text();
      logger.error(`${SERVICE} GitHub create repo failed`, { error: err });
      return null;
    }
    const r = await res.json() as Record<string, unknown>;
    return {
      id: String(r.id),
      name: r.name as string,
      fullName: r.full_name as string,
      url: r.html_url as string,
      private: r.private as boolean,
      defaultBranch: (r.default_branch as string) || "main",
    };
  }

  private async createGitLabRepo(token: string, name: string, isPrivate: boolean): Promise<GitRepo | null> {
    const res = await apiRequest("https://gitlab.com/api/v4/projects", {
      method: "POST",
      headers: { "PRIVATE-TOKEN": token },
      body: JSON.stringify({ name, visibility: isPrivate ? "private" : "public", initialize_with_readme: true }),
    });
    if (!res.ok) return null;
    const r = await res.json() as Record<string, unknown>;
    return {
      id: String(r.id),
      name: r.name as string,
      fullName: r.path_with_namespace as string,
      url: r.web_url as string,
      private: (r.visibility as string) === "private",
      defaultBranch: (r.default_branch as string) || "main",
    };
  }

  private async createBitbucketRepo(token: string, name: string, isPrivate: boolean): Promise<GitRepo | null> {
    const userRes = await apiRequest("https://api.bitbucket.org/2.0/user", {
      headers: { Authorization: this.bitbucketAuth(token) },
    });
    if (!userRes.ok) return null;
    const userData = await userRes.json() as Record<string, unknown>;
    const username = userData.username as string;

    const res = await apiRequest(`https://api.bitbucket.org/2.0/repositories/${username}/${name.toLowerCase().replace(/[^a-z0-9-]/g, "-")}`, {
      method: "PUT",
      headers: { Authorization: this.bitbucketAuth(token) },
      body: JSON.stringify({ scm: "git", is_private: isPrivate }),
    });
    if (!res.ok) return null;
    const r = await res.json() as Record<string, unknown>;
    return {
      id: r.uuid as string,
      name: r.name as string,
      fullName: r.full_name as string,
      url: (((r.links as Record<string, unknown>)?.html as Record<string, unknown>)?.href as string) || "",
      private: r.is_private as boolean,
      defaultBranch: "main",
    };
  }

  private async pushToGitHub(
    token: string, owner: string, repo: string,
    files: Array<{ path: string; content: string }>,
    commitMessage: string, branch?: string
  ): Promise<GitPushResult> {
    try {
      const targetBranch = branch || "main";

      const refRes = await apiRequest(`https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${targetBranch}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      let baseSha: string | undefined;
      let baseTreeSha: string | undefined;

      if (refRes.ok) {
        const refData = await refRes.json() as Record<string, unknown>;
        baseSha = (refData.object as Record<string, unknown>).sha as string;
        const commitRes = await apiRequest(`https://api.github.com/repos/${owner}/${repo}/git/commits/${baseSha}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (commitRes.ok) {
          const commitData = await commitRes.json() as Record<string, unknown>;
          baseTreeSha = (commitData.tree as Record<string, unknown>).sha as string;
        }
      }

      const treeItems = files.map((f) => ({
        path: f.path,
        mode: "100644" as const,
        type: "blob" as const,
        content: f.content,
      }));

      const treePayload: Record<string, unknown> = { tree: treeItems };
      if (baseTreeSha) treePayload.base_tree = baseTreeSha;

      const treeRes = await apiRequest(`https://api.github.com/repos/${owner}/${repo}/git/trees`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(treePayload),
      });
      if (!treeRes.ok) {
        const err = await treeRes.text();
        return { success: false, error: `Failed to create tree: ${err}` };
      }
      const treeData = await treeRes.json() as Record<string, unknown>;

      const commitPayload: Record<string, unknown> = {
        message: commitMessage,
        tree: treeData.sha,
      };
      if (baseSha) commitPayload.parents = [baseSha];

      const newCommitRes = await apiRequest(`https://api.github.com/repos/${owner}/${repo}/git/commits`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(commitPayload),
      });
      if (!newCommitRes.ok) {
        const err = await newCommitRes.text();
        return { success: false, error: `Failed to create commit: ${err}` };
      }
      const newCommitData = await newCommitRes.json() as Record<string, unknown>;
      const newSha = newCommitData.sha as string;

      const updateRefMethod = baseSha ? "PATCH" : "POST";
      const updateRefUrl = baseSha
        ? `https://api.github.com/repos/${owner}/${repo}/git/refs/heads/${targetBranch}`
        : `https://api.github.com/repos/${owner}/${repo}/git/refs`;
      const updateRefBody = baseSha
        ? { sha: newSha, force: true }
        : { ref: `refs/heads/${targetBranch}`, sha: newSha };

      const updateRefRes = await apiRequest(updateRefUrl, {
        method: updateRefMethod,
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(updateRefBody),
      });
      if (!updateRefRes.ok) {
        const err = await updateRefRes.text();
        return { success: false, error: `Failed to update ref: ${err}` };
      }

      logger.info(`${SERVICE} pushed to GitHub`, { owner, repo, sha: newSha.substring(0, 7) });
      return {
        success: true,
        commitSha: newSha,
        commitUrl: `https://github.com/${owner}/${repo}/commit/${newSha}`,
      };
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      return { success: false, error: msg };
    }
  }

  private async pushToGitLab(
    token: string, owner: string, repo: string,
    files: Array<{ path: string; content: string }>,
    commitMessage: string, branch?: string
  ): Promise<GitPushResult> {
    try {
      const projectPath = encodeURIComponent(`${owner}/${repo}`);
      const targetBranch = branch || "main";

      const actions = files.map((f) => ({
        action: "create" as const,
        file_path: f.path,
        content: f.content,
      }));

      const existingFilesRes = await apiRequest(`https://gitlab.com/api/v4/projects/${projectPath}/repository/tree?per_page=100&ref=${targetBranch}`, {
        headers: { "PRIVATE-TOKEN": token },
      });
      const existingPaths = new Set<string>();
      if (existingFilesRes.ok) {
        const treeData = await existingFilesRes.json() as Array<Record<string, unknown>>;
        treeData.forEach((item) => existingPaths.add(item.path as string));
      }

      const adjustedActions = actions.map((a) => ({
        ...a,
        action: existingPaths.has(a.file_path) ? ("update" as const) : ("create" as const),
      }));

      const res = await apiRequest(`https://gitlab.com/api/v4/projects/${projectPath}/repository/commits`, {
        method: "POST",
        headers: { "PRIVATE-TOKEN": token },
        body: JSON.stringify({
          branch: targetBranch,
          commit_message: commitMessage,
          actions: adjustedActions,
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        return { success: false, error: `GitLab push failed: ${err}` };
      }

      const data = await res.json() as Record<string, unknown>;
      const sha = data.id as string;

      logger.info(`${SERVICE} pushed to GitLab`, { owner, repo, sha: sha.substring(0, 7) });
      return {
        success: true,
        commitSha: sha,
        commitUrl: data.web_url as string,
      };
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      return { success: false, error: msg };
    }
  }

  private async pushToBitbucket(
    token: string, owner: string, repo: string,
    files: Array<{ path: string; content: string }>,
    commitMessage: string, branch?: string
  ): Promise<GitPushResult> {
    try {
      const targetBranch = branch || "main";

      const formData = new FormData();
      formData.append("message", commitMessage);
      formData.append("branch", targetBranch);

      for (const file of files) {
        const blob = new Blob([file.content], { type: "text/plain" });
        formData.append(file.path, blob, file.path);
      }

      const res = await fetch(`https://api.bitbucket.org/2.0/repositories/${owner}/${repo}/src`, {
        method: "POST",
        headers: { Authorization: this.bitbucketAuth(token) },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.text();
        return { success: false, error: `Bitbucket push failed: ${err}` };
      }

      logger.info(`${SERVICE} pushed to Bitbucket`, { owner, repo });
      return {
        success: true,
        commitUrl: `https://bitbucket.org/${owner}/${repo}/commits`,
      };
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      return { success: false, error: msg };
    }
  }
}

export const gitPublishingService = lazyService(() => GitPublishingService.getInstance());
