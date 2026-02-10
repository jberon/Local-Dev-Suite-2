import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Server } from "lucide-react";
import type { CloudProvider, CloudLLMSettings } from "@/components/cloud-llm-settings";
import { PROVIDER_INFO } from "@/components/cloud-llm-settings";

interface PreferencesTabContentProps {
  localSettings: CloudLLMSettings;
  enabledProviders: CloudProvider[];
  onPrimaryProviderChange: (provider: CloudProvider) => void;
}

export function PreferencesTabContent({
  localSettings,
  enabledProviders,
  onPrimaryProviderChange,
}: PreferencesTabContentProps) {
  return (
    <div className="space-y-4 mt-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Server className="w-4 h-4" />
            Primary Provider
          </CardTitle>
          <CardDescription>
            Choose which provider to use when cloud LLM is enabled.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {enabledProviders.length > 0 ? (
            <Select
              value={localSettings.primaryProvider}
              onValueChange={(value: CloudProvider) => onPrimaryProviderChange(value)}
            >
              <SelectTrigger data-testid="select-primary-provider">
                <SelectValue placeholder="Select primary provider" />
              </SelectTrigger>
              <SelectContent>
                {enabledProviders.map((provider) => (
                  <SelectItem key={provider} value={provider}>
                    {PROVIDER_INFO[provider].name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm text-muted-foreground">
              Enable at least one provider with an API key to select a primary provider.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fallback Configuration</CardTitle>
          <CardDescription>
            If the primary provider fails, LocalForge will automatically try other enabled providers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {enabledProviders.length > 1 ? (
            <div className="space-y-2">
              <p className="text-sm">Fallback order:</p>
              <ol className="list-decimal list-inside text-sm text-muted-foreground">
                {enabledProviders
                  .filter(p => p !== localSettings.primaryProvider)
                  .map((provider, idx) => (
                    <li key={provider}>{idx + 1}. {PROVIDER_INFO[provider].name}</li>
                  ))}
              </ol>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Enable multiple providers to configure fallback behavior.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
