import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Share2, Copy, Check, Trash2, Link, Clock, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ShareToken {
  id: string;
  projectId: string;
  token: string;
  accessLevel: string;
  expiresAt: number | null;
  createdAt: number;
  revokedAt: number | null;
}

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
}

export function ShareDialog({ open, onOpenChange, projectId, projectName }: ShareDialogProps) {
  const [expiryOption, setExpiryOption] = useState("7d");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { toast } = useToast();

  const { data: tokens = [], isLoading } = useQuery<ShareToken[]>({
    queryKey: ["/api/projects", projectId, "share"],
    enabled: open && !!projectId,
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const expiryMs: Record<string, number | undefined> = {
        "1h": 3600000,
        "24h": 86400000,
        "7d": 604800000,
        "30d": 2592000000,
        "never": undefined,
      };
      const res = await apiRequest("POST", `/api/projects/${projectId}/share`, {
        expiresInMs: expiryMs[expiryOption],
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "share"] });
      toast({ title: "Share link created" });
    },
  });

  const revokeMut = useMutation({
    mutationFn: async (tokenId: string) => {
      await apiRequest("DELETE", `/api/share/${tokenId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "share"] });
      toast({ title: "Link revoked" });
    },
  });

  const getShareUrl = (token: string) => {
    return `${window.location.origin}/shared/${token}`;
  };

  const handleCopy = (token: ShareToken) => {
    navigator.clipboard.writeText(getShareUrl(token.token));
    setCopiedId(token.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatExpiry = (expiresAt: number | null) => {
    if (!expiresAt) return "Never";
    const diff = expiresAt - Date.now();
    if (diff < 0) return "Expired";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m left`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h left`;
    return `${Math.floor(diff / 86400000)}d left`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="dialog-share-project">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-share-title">
            <Share2 className="h-5 w-5 text-primary" />
            Share "{projectName}"
          </DialogTitle>
          <DialogDescription data-testid="text-share-desc">
            Create a read-only link to share this project with others.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1.5">
              <Label>Link expires in</Label>
              <Select value={expiryOption} onValueChange={setExpiryOption}>
                <SelectTrigger data-testid="select-expiry">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1h">1 hour</SelectItem>
                  <SelectItem value="24h">24 hours</SelectItem>
                  <SelectItem value="7d">7 days</SelectItem>
                  <SelectItem value="30d">30 days</SelectItem>
                  <SelectItem value="never">Never</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => createMut.mutate()}
              disabled={createMut.isPending}
              data-testid="button-create-share-link"
            >
              {createMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <Link className="h-4 w-4 mr-1.5" />
              )}
              Create Link
            </Button>
          </div>

          {isLoading ? (
            <div className="text-center py-4 text-sm text-muted-foreground">Loading...</div>
          ) : tokens.length === 0 ? (
            <div className="text-center py-4 text-sm text-muted-foreground" data-testid="text-no-share-links">
              No active share links. Create one above.
            </div>
          ) : (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Active links ({tokens.length})</Label>
              {tokens.map(token => (
                <Card key={token.id} className="overflow-visible" data-testid={`card-share-token-${token.id}`}>
                  <div className="p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        value={getShareUrl(token.token)}
                        readOnly
                        className="text-xs font-mono flex-1"
                        data-testid={`input-share-url-${token.id}`}
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => handleCopy(token)}
                        data-testid={`button-copy-share-${token.id}`}
                      >
                        {copiedId === token.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => revokeMut.mutate(token.id)}
                        data-testid={`button-revoke-share-${token.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span data-testid={`text-share-expiry-${token.id}`}>
                        {formatExpiry(token.expiresAt)}
                      </span>
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        {token.accessLevel}
                      </Badge>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
