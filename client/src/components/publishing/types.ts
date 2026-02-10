export interface GeneratedFile {
  path: string;
  content: string;
  language?: string;
}

export interface PublishingPanelProps {
  projectId: number;
  projectName: string;
  generatedFiles: GeneratedFile[];
  isFullStack: boolean;
}

export type BuildTarget = "standalone" | "docker" | "serverless";
export type PackageFormat = "zip" | "tar";

export interface BuildConfig {
  target: BuildTarget;
  includeDocker: boolean;
  includeCICD: boolean;
  includeTests: boolean;
  includeEnvTemplate: boolean;
}
