import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from "lucide-react";
import { type GitProvider, type GitConnection, PROVIDERS } from "./types";

interface ProviderSelectorProps {
  selectedProvider: GitProvider;
  onSelectProvider: (provider: GitProvider) => void;
  connections: GitConnection[];
}

export function ProviderSelector({
  selectedProvider,
  onSelectProvider,
  connections,
}: ProviderSelectorProps) {
  return (
    <Card className="overflow-visible">
      <div className="p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-foreground mb-3" data-testid="text-provider-label">Select Provider</h2>
          <div className="grid grid-cols-3 gap-3">
            {PROVIDERS.map((prov) => {
              const ProvIcon = prov.icon;
              const isActive = selectedProvider === prov.id;
              const isConnected = connections.some((c) => c.provider === prov.id && c.validated);
              return (
                <button
                  key={prov.id}
                  onClick={() => onSelectProvider(prov.id)}
                  className={`relative p-4 rounded-md border text-center transition-colors hover-elevate ${
                    isActive
                      ? "border-primary bg-primary/5"
                      : "border-border"
                  }`}
                  data-testid={`button-provider-${prov.id}`}
                  aria-label={`Select ${prov.name} as git provider`}
                >
                  <ProvIcon className="h-6 w-6 mx-auto mb-2 text-foreground" />
                  <p className="text-sm font-medium text-foreground">{prov.name}</p>
                  {isConnected && (
                    <Badge variant="secondary" className="absolute -top-2 -right-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border">
                      <CheckCircle2 className="h-3 w-3" />
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}
