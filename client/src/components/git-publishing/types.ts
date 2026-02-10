import { SiGithub, SiGitlab, SiBitbucket } from "react-icons/si";

export type GitProvider = "github" | "gitlab" | "bitbucket";

export interface GitRepo {
  id: string;
  name: string;
  fullName: string;
  url: string;
  private: boolean;
  defaultBranch: string;
}

export interface GitUser {
  login: string;
  name?: string;
  avatarUrl?: string;
}

export interface GitConnection {
  provider: GitProvider;
  token: string;
  user: GitUser | null;
  validated: boolean;
}

export interface ProviderInfo {
  id: GitProvider;
  name: string;
  icon: typeof SiGithub;
  tokenUrl: string;
  tokenHelp: string;
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "github",
    name: "GitHub",
    icon: SiGithub,
    tokenUrl: "https://github.com/settings/tokens/new",
    tokenHelp: "Create a Personal Access Token with 'repo' scope",
  },
  {
    id: "gitlab",
    name: "GitLab",
    icon: SiGitlab,
    tokenUrl: "https://gitlab.com/-/user_settings/personal_access_tokens",
    tokenHelp: "Create a Personal Access Token with 'api' scope",
  },
  {
    id: "bitbucket",
    name: "Bitbucket",
    icon: SiBitbucket,
    tokenUrl: "https://bitbucket.org/account/settings/app-passwords/",
    tokenHelp: "Create an App Password with 'Repositories: Write' permission",
  },
];

export function apiCall(endpoint: string, body: Record<string, unknown>) {
  return fetch(`/api/git${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
