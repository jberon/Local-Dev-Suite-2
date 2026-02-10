import { useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Container, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { CommandBlock, FilePreviewCard } from "./shared-components";
import {
  getDockerfileContent,
  getDockerComposeContent,
  getEnvTemplateContent,
  getMakefileContent,
} from "./templates";

interface DockerTabProps {
  safeName: string;
  projectName: string;
  isFullStack: boolean;
}

export function DockerTab({ safeName, projectName, isFullStack }: DockerTabProps) {
  const { toast } = useToast();

  const dockerfileContent = getDockerfileContent();
  const dockerComposeContent = getDockerComposeContent(safeName);
  const envTemplateContent = getEnvTemplateContent(projectName, safeName);
  const makefileContent = getMakefileContent(projectName);

  const handleCopyToClipboard = useCallback(async (content: string, name: string) => {
    await navigator.clipboard.writeText(content);
    toast({ title: "Copied!", description: `${name} copied to clipboard` });
  }, [toast]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Container className="h-4 w-4" />
            Docker Configuration
          </CardTitle>
          <CardDescription>
            Container-ready configuration for consistent deployments
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FilePreviewCard
            title="Dockerfile"
            content={dockerfileContent}
            onCopy={() => handleCopyToClipboard(dockerfileContent, "Dockerfile")}
          />

          {isFullStack && (
            <FilePreviewCard
              title="docker-compose.yml"
              content={dockerComposeContent}
              onCopy={() => handleCopyToClipboard(dockerComposeContent, "docker-compose.yml")}
            />
          )}

          <Separator />

          <div className="space-y-3">
            <h4 className="text-sm font-medium">Build & Run Commands</h4>
            {isFullStack ? (
              <>
                <CommandBlock
                  command="docker-compose build"
                  description="Build containers"
                />
                <CommandBlock
                  command="docker-compose up -d"
                  description="Start services"
                />
                <CommandBlock
                  command="docker-compose logs -f"
                  description="View logs"
                />
              </>
            ) : (
              <>
                <CommandBlock
                  command={`docker build -t ${safeName} .`}
                  description="Build image"
                />
                <CommandBlock
                  command={`docker run -p 3000:3000 ${safeName}`}
                  description="Run container"
                />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Additional Files
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <FilePreviewCard
            title=".env.example"
            content={envTemplateContent}
            onCopy={() => handleCopyToClipboard(envTemplateContent, ".env.example")}
          />
          <FilePreviewCard
            title="Makefile"
            content={makefileContent}
            onCopy={() => handleCopyToClipboard(makefileContent, "Makefile")}
          />
        </CardContent>
      </Card>
    </div>
  );
}
