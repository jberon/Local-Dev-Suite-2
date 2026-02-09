import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Globe } from "lucide-react";
import type { LLMSettings } from "@shared/schema";

interface WebSearchPermission {
  message: string;
  needsApiKey: boolean;
  pendingContent?: string;
}

interface WebSearchDialogProps {
  webSearchPermissionPending: WebSearchPermission | null;
  setWebSearchPermissionPending: (value: WebSearchPermission | null) => void;
  settings: LLMSettings;
  setSettings: (settings: LLMSettings) => void;
  handleSendMessage: (content: string) => void;
  toast: (opts: { title: string; description?: string }) => void;
}

export function WebSearchDialog({
  webSearchPermissionPending,
  setWebSearchPermissionPending,
  settings,
  setSettings,
  handleSendMessage,
  toast,
}: WebSearchDialogProps) {
  return (
    <AlertDialog 
      open={!!webSearchPermissionPending} 
      onOpenChange={(open) => !open && setWebSearchPermissionPending(null)}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-emerald-500" />
            Enable Web Search?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3">
            <p>{webSearchPermissionPending?.message}</p>
            {webSearchPermissionPending?.needsApiKey && (
              <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-md p-3">
                <p className="text-amber-700 dark:text-amber-300 font-medium">API Key Required</p>
                <p className="text-amber-600 dark:text-amber-400 text-sm mt-1">
                  Click the Settings button in the left sidebar, scroll to "Web Search" section, and add your Serper.dev API key. Get a free key at serper.dev
                </p>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Web search uses Serper.dev to fetch current information from the internet.
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel 
            onClick={() => {
              setWebSearchPermissionPending(null);
              toast({
                title: "Continuing without web search",
                description: "Results may not include the latest information",
              });
            }}
            data-testid="button-skip-web-search"
          >
            Continue Without
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (webSearchPermissionPending?.needsApiKey) {
                toast({
                  title: "Add API Key",
                  description: "Open Settings to add your Serper.dev API key",
                });
              } else {
                const newSettings = { ...settings, webSearchEnabled: true };
                setSettings(newSettings);
                toast({
                  title: "Web Search Enabled",
                  description: "Retrying your request with web search...",
                });
                if (webSearchPermissionPending?.pendingContent) {
                  setTimeout(() => {
                    handleSendMessage(webSearchPermissionPending.pendingContent!);
                  }, 500);
                }
              }
              setWebSearchPermissionPending(null);
            }}
            data-testid="button-enable-web-search"
          >
            {webSearchPermissionPending?.needsApiKey ? (
              "Got it"
            ) : (
              <>
                <Globe className="h-4 w-4 mr-2" />
                Enable & Continue
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
