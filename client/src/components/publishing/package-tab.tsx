import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  FileArchive,
  Download,
  Terminal,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { getErrorMessage } from "@/lib/errors";
import { CommandBlock } from "./shared-components";
import type { BuildConfig, GeneratedFile } from "./types";

interface PackageTabProps {
  projectId: number;
  safeName: string;
  fileCount: number;
  sizeKB: number;
  isFullStack: boolean;
  generatedFiles: GeneratedFile[];
  buildConfig: BuildConfig;
  setBuildConfig: (updater: (c: BuildConfig) => BuildConfig) => void;
}

export function PackageTab({
  projectId,
  safeName,
  fileCount,
  sizeKB,
  isFullStack,
  generatedFiles,
  buildConfig,
  setBuildConfig,
}: PackageTabProps) {
  const { toast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const handleDownloadPackage = useCallback(async () => {
    if (generatedFiles.length === 0) {
      toast({ title: "No files", description: "Generate some code first", variant: "destructive" });
      return;
    }

    setIsDownloading(true);
    setDownloadProgress(10);

    try {
      const response = await apiRequest("POST", `/api/projects/${projectId}/package`, {
        format: "zip",
        includeDocker: buildConfig.includeDocker,
        includeCICD: buildConfig.includeCICD,
        includeEnvTemplate: buildConfig.includeEnvTemplate,
      });

      setDownloadProgress(50);

      const blob = await response.blob();
      setDownloadProgress(80);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName}-project.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      setDownloadProgress(100);
      toast({ title: "Downloaded!", description: `${safeName}-project.zip saved successfully` });
    } catch (error: unknown) {
      toast({ title: "Download failed", description: getErrorMessage(error) || "Failed to create package", variant: "destructive" });
    } finally {
      setIsDownloading(false);
      setTimeout(() => setDownloadProgress(0), 1000);
    }
  }, [projectId, generatedFiles, buildConfig, safeName, toast]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileArchive className="h-4 w-4" />
            Download Project Package
          </CardTitle>
          <CardDescription>
            Get a ready-to-run ZIP file with all your generated code
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2 p-3 rounded-md border hover-elevate cursor-pointer">
              <input
                type="checkbox"
                checked={buildConfig.includeDocker}
                onChange={(e) => setBuildConfig(c => ({ ...c, includeDocker: e.target.checked }))}
                className="rounded"
                data-testid="checkbox-include-docker"
              />
              <div>
                <p className="text-sm font-medium">Include Docker</p>
                <p className="text-xs text-muted-foreground">Dockerfile & compose</p>
              </div>
            </label>
            <label className="flex items-center gap-2 p-3 rounded-md border hover-elevate cursor-pointer">
              <input
                type="checkbox"
                checked={buildConfig.includeEnvTemplate}
                onChange={(e) => setBuildConfig(c => ({ ...c, includeEnvTemplate: e.target.checked }))}
                className="rounded"
                data-testid="checkbox-include-env"
              />
              <div>
                <p className="text-sm font-medium">Include .env Template</p>
                <p className="text-xs text-muted-foreground">Environment config</p>
              </div>
            </label>
            <label className="flex items-center gap-2 p-3 rounded-md border hover-elevate cursor-pointer">
              <input
                type="checkbox"
                checked={buildConfig.includeCICD}
                onChange={(e) => setBuildConfig(c => ({ ...c, includeCICD: e.target.checked }))}
                className="rounded"
                data-testid="checkbox-include-cicd"
              />
              <div>
                <p className="text-sm font-medium">Include CI/CD</p>
                <p className="text-xs text-muted-foreground">GitHub Actions</p>
              </div>
            </label>
            <label className="flex items-center gap-2 p-3 rounded-md border hover-elevate cursor-pointer">
              <input
                type="checkbox"
                checked={buildConfig.includeTests}
                onChange={(e) => setBuildConfig(c => ({ ...c, includeTests: e.target.checked }))}
                className="rounded"
                data-testid="checkbox-include-tests"
              />
              <div>
                <p className="text-sm font-medium">Include Tests</p>
                <p className="text-xs text-muted-foreground">Test setup</p>
              </div>
            </label>
          </div>

          {downloadProgress > 0 && (
            <Progress value={downloadProgress} className="h-2" />
          )}

          <Button
            onClick={handleDownloadPackage}
            disabled={isDownloading || fileCount === 0}
            className="w-full"
            size="lg"
            data-testid="button-download-package"
          >
            {isDownloading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Packaging...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Download {safeName}-project.zip
              </>
            )}
          </Button>

          <p className="text-xs text-muted-foreground text-center">
            Contains {fileCount} files (~{sizeKB} KB)
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Terminal className="h-4 w-4" />
            Quick Start Commands
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <CommandBlock
            command={`unzip ${safeName}-project.zip && cd ${safeName}`}
            description="1. Extract and enter project"
          />
          <CommandBlock
            command="npm install"
            description="2. Install dependencies"
          />
          {isFullStack && (
            <CommandBlock
              command="npm run db:push"
              description="3. Setup database"
            />
          )}
          <CommandBlock
            command="npm run dev"
            description={isFullStack ? "4. Start development server" : "3. Start development server"}
          />
        </CardContent>
      </Card>
    </div>
  );
}
