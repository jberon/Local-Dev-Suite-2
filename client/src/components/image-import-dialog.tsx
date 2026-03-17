import { useState, useCallback, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import {
  Upload,
  Image,
  FileImage,
  Wand2,
  Loader2,
  CheckCircle,
  X,
  Eye,
  Figma,
  Link,
  AlertCircle,
  Palette,
  Type,
  Layers,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AnalysisResult {
  importId: string;
  elements: DetectedElement[];
  layout?: string;
  colors?: string[];
  fonts?: string[];
}

interface DetectedElement {
  type: string;
  name: string;
  confidence: number;
  properties?: Record<string, string>;
}

interface FramePrompt {
  frameName: string;
  prompt: string;
}

interface FigmaFetchResult {
  id: string;
  fileName: string;
  frameNames: string[];
  previewImageUrl?: string;
  colors: string[];
  fonts: string[];
  nodeCount: number;
  structuredPrompt: string;
  framePrompts: FramePrompt[];
}

interface ImageImportDialogProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCodeGenerated?: (prompt: string) => void;
}

type SourceType = "screenshot" | "design-export" | "figma-export";

const SOURCE_LABELS: Record<SourceType, string> = {
  screenshot: "Screenshot",
  "design-export": "Design Export",
  "figma-export": "Figma Export",
};

const FIGMA_TOKEN_KEY = "localforge-figma-token";

export function ImageImportDialog({
  projectId,
  open,
  onOpenChange,
  onCodeGenerated,
}: ImageImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<SourceType>("screenshot");
  const [importId, setImportId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [figmaUrl, setFigmaUrl] = useState("");
  const [figmaResult, setFigmaResult] = useState<FigmaFetchResult | null>(null);
  const [activeTab, setActiveTab] = useState("image");
  const [figmaTokenPresent, setFigmaTokenPresent] = useState(!!localStorage.getItem(FIGMA_TOKEN_KEY));
  const [selectedFrameIdx, setSelectedFrameIdx] = useState<number | null>(null);

  const createImportMutation = useMutation({
    mutationFn: async ({ fileName, imageData }: { fileName: string; imageData: string }) => {
      const res = await apiRequest("POST", "/api/optimization/image-import/create", {
        projectId,
        sourceType,
        fileName,
        imageData,
      });
      return res.json() as Promise<{ importId: string }>;
    },
    onSuccess: (data) => {
      setImportId(data.importId);
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/optimization/image-import/${id}/analyze`, {});
      return res.json() as Promise<AnalysisResult>;
    },
    onSuccess: (data) => {
      setAnalysis(data);
    },
  });

  const generatePromptMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/optimization/image-import/${id}/generate-prompt`, {});
      return res.json() as Promise<{ prompt: string }>;
    },
    onSuccess: (data) => {
      onCodeGenerated?.(data.prompt);
      handleReset();
      onOpenChange(false);
    },
  });

  const figmaFetchMutation = useMutation({
    mutationFn: async ({ url, token }: { url: string; token: string }) => {
      const res = await apiRequest("POST", "/api/optimization/figma-import/fetch", {
        figmaUrl: url,
        accessToken: token,
      });
      return res.json() as Promise<FigmaFetchResult>;
    },
    onSuccess: (data) => {
      setFigmaResult(data);
    },
  });

  const handleFileSelect = useCallback(
    (selectedFile: File) => {
      setFile(selectedFile);
      setAnalysis(null);
      setImportId(null);

      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        setPreview(dataUrl);
      };
      reader.readAsDataURL(selectedFile);
    },
    []
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = e.target.files?.[0];
      if (selected) handleFileSelect(selected);
    },
    [handleFileSelect]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const dropped = e.dataTransfer.files?.[0];
      if (dropped && dropped.type.startsWith("image/")) {
        handleFileSelect(dropped);
      }
    },
    [handleFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleAnalyze = useCallback(async () => {
    if (!file || !preview) return;

    let currentImportId = importId;
    if (!currentImportId) {
      const result = await createImportMutation.mutateAsync({
        fileName: file.name,
        imageData: preview,
      });
      currentImportId = result.importId;
    }

    if (currentImportId) {
      analyzeMutation.mutate(currentImportId);
    }
  }, [file, preview, importId, createImportMutation, analyzeMutation]);

  const handleGenerateCode = useCallback(() => {
    if (importId) {
      generatePromptMutation.mutate(importId);
    }
  }, [importId, generatePromptMutation]);

  const handleReset = useCallback(() => {
    setFile(null);
    setPreview(null);
    setImportId(null);
    setAnalysis(null);
    setIsDragOver(false);
    setFigmaUrl("");
    setFigmaResult(null);
    setSelectedFrameIdx(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handleFigmaFetch = useCallback(() => {
    const token = localStorage.getItem(FIGMA_TOKEN_KEY);
    if (!token) return;
    if (!figmaUrl.trim()) return;
    figmaFetchMutation.mutate({ url: figmaUrl.trim(), token });
  }, [figmaUrl, figmaFetchMutation]);

  const buildMultiFramePrompt = useCallback((result: FigmaFetchResult): string => {
    const frameList = result.framePrompts.map((fp) => fp.frameName).join(", ");
    const sections = result.framePrompts.map((fp) => {
      const safeName = fp.frameName.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase();
      return `[FILE: src/components/${safeName}.tsx]\n${fp.prompt}`;
    }).join("\n\n");

    return [
      `Generate a multi-page React application from Figma design "${result.fileName}".`,
      `Create separate component files for each frame: ${frameList}.`,
      `Use Tailwind CSS and shadcn/ui components. Each file should be a self-contained page component.`,
      "",
      sections,
    ].join("\n");
  }, []);

  const handleFigmaGenerate = useCallback(() => {
    if (!figmaResult) return;

    let prompt: string;
    if (selectedFrameIdx !== null && figmaResult.framePrompts[selectedFrameIdx]) {
      prompt = figmaResult.framePrompts[selectedFrameIdx].prompt;
    } else if (figmaResult.framePrompts.length > 1) {
      prompt = buildMultiFramePrompt(figmaResult);
    } else {
      prompt = figmaResult.structuredPrompt;
    }

    onCodeGenerated?.(prompt);
    handleReset();
    onOpenChange(false);
  }, [figmaResult, selectedFrameIdx, onCodeGenerated, onOpenChange, handleReset, buildMultiFramePrompt]);

  const isAnalyzing = createImportMutation.isPending || analyzeMutation.isPending;
  const isFigmaUrlValid = /figma\.com\/(file|design)\/[a-zA-Z0-9]+/.test(figmaUrl);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" data-testid="image-import-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileImage className="w-5 h-5 text-primary" />
            Import Design
          </DialogTitle>
          <DialogDescription>
            Upload an image or import directly from Figma
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="image" className="text-xs" data-testid="tab-image-import">
              <Image className="w-3.5 h-3.5 mr-1.5" />
              Image Upload
            </TabsTrigger>
            <TabsTrigger value="figma" className="text-xs" data-testid="tab-figma-import">
              <Figma className="w-3.5 h-3.5 mr-1.5" />
              Figma URL
            </TabsTrigger>
          </TabsList>

          <TabsContent value="image" className="space-y-4 mt-4">
            {!preview ? (
              <div
                className={`
                  flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed rounded-xl cursor-pointer transition-colors
                  ${isDragOver ? "border-primary bg-primary/5" : "border-border"}
                `}
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                data-testid="dropzone-upload"
              >
                <Upload className="w-8 h-8 text-muted-foreground" />
                <div className="text-center">
                  <p className="text-sm font-medium">Drop an image here or click to upload</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Supports PNG, JPG, SVG
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  className="hidden"
                  onChange={handleInputChange}
                  data-testid="input-file-upload"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative rounded-xl border overflow-hidden">
                  <img
                    src={preview}
                    alt="Uploaded design preview"
                    className="w-full max-h-48 object-contain bg-muted/30"
                    data-testid="img-preview"
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm"
                    onClick={handleReset}
                    data-testid="button-remove-image"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary" className="text-[10px]">
                    <Image className="w-3 h-3 mr-1" />
                    {file?.name}
                  </Badge>
                  {file && (
                    <Badge variant="outline" className="text-[10px]">
                      {(file.size / 1024).toFixed(1)} KB
                    </Badge>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-medium">Source Type</label>
              <Select
                value={sourceType}
                onValueChange={(val) => setSourceType(val as SourceType)}
              >
                <SelectTrigger data-testid="select-source-type">
                  <SelectValue placeholder="Select source type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="screenshot" data-testid="select-item-screenshot">
                    Screenshot
                  </SelectItem>
                  <SelectItem value="design-export" data-testid="select-item-design-export">
                    Design Export
                  </SelectItem>
                  <SelectItem value="figma-export" data-testid="select-item-figma-export">
                    Figma Export
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {!analysis && (
              <Button
                className="w-full"
                onClick={handleAnalyze}
                disabled={!file || isAnalyzing}
                data-testid="button-analyze-design"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4 mr-2" />
                )}
                Analyze Design
              </Button>
            )}

            {analysis && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span className="text-sm font-medium">Analysis Complete</span>
                </div>

                <Card>
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center gap-1.5 mb-1">
                      <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs font-medium">Detected Elements</span>
                      <Badge variant="secondary" className="text-[10px] ml-auto">
                        {analysis.elements.length} found
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      {analysis.elements.map((el, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 p-1.5 rounded bg-muted/50 text-xs"
                          data-testid={`detected-element-${idx}`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Badge variant="outline" className="text-[10px] shrink-0">
                              {el.type}
                            </Badge>
                            <span className="truncate">{el.name}</span>
                          </div>
                          <span className="text-muted-foreground shrink-0">
                            {Math.round(el.confidence * 100)}%
                          </span>
                        </div>
                      ))}
                    </div>

                    {analysis.layout && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Layout: <span className="font-medium">{analysis.layout}</span>
                      </div>
                    )}

                    {analysis.colors && analysis.colors.length > 0 && (
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-xs text-muted-foreground">Colors:</span>
                        <div className="flex gap-1">
                          {analysis.colors.map((color, idx) => (
                            <div
                              key={idx}
                              className="w-4 h-4 rounded-sm border border-border"
                              style={{ backgroundColor: color }}
                              title={color}
                              data-testid={`color-swatch-${idx}`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Button
                  className="w-full"
                  onClick={handleGenerateCode}
                  disabled={generatePromptMutation.isPending}
                  data-testid="button-generate-code"
                >
                  {generatePromptMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Wand2 className="w-4 h-4 mr-2" />
                  )}
                  Generate Code
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="figma" className="space-y-4 mt-4">
            {!figmaTokenPresent ? (
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Figma Access Token Required</p>
                      <p className="text-xs text-muted-foreground">
                        To import designs from Figma, you need a personal access token. You can configure it in Settings under the Connection tab.
                      </p>
                      <FigmaTokenInline onSaved={() => setFigmaTokenPresent(true)} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="figma-url" className="text-xs font-medium">
                    Figma URL
                  </Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        id="figma-url"
                        placeholder="https://www.figma.com/design/XXXX/..."
                        value={figmaUrl}
                        onChange={(e) => {
                          setFigmaUrl(e.target.value);
                          setFigmaResult(null);
                        }}
                        className="pl-9"
                        data-testid="input-figma-url"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Paste a Figma file or frame URL. Frame URLs import a specific frame; file URLs import the first page.
                  </p>
                </div>

                {!figmaResult && (
                  <Button
                    className="w-full"
                    onClick={handleFigmaFetch}
                    disabled={!isFigmaUrlValid || figmaFetchMutation.isPending}
                    data-testid="button-fetch-figma"
                  >
                    {figmaFetchMutation.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Figma className="w-4 h-4 mr-2" />
                    )}
                    {figmaFetchMutation.isPending ? "Fetching design..." : "Fetch from Figma"}
                  </Button>
                )}

                {figmaFetchMutation.isError && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-xs" data-testid="figma-error">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{figmaFetchMutation.error instanceof Error ? figmaFetchMutation.error.message : "Failed to fetch Figma design"}</span>
                  </div>
                )}

                {figmaResult && (
                  <div className="space-y-3 animate-in fade-in duration-300">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span className="text-sm font-medium">Design Extracted</span>
                    </div>

                    {figmaResult.previewImageUrl && (
                      <div className="relative rounded-xl border overflow-hidden">
                        <img
                          src={figmaResult.previewImageUrl}
                          alt={`Preview of ${figmaResult.fileName}`}
                          className="w-full max-h-48 object-contain bg-muted/30"
                          data-testid="img-figma-preview"
                        />
                      </div>
                    )}

                    <Card>
                      <CardContent className="p-3 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="text-xs font-medium truncate">{figmaResult.fileName}</span>
                        </div>

                        {figmaResult.frameNames.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {figmaResult.frameNames.slice(0, 8).map((name, idx) => (
                              <Badge key={idx} variant="secondary" className="text-[10px]" data-testid={`figma-frame-${idx}`}>
                                {name}
                              </Badge>
                            ))}
                            {figmaResult.frameNames.length > 8 && (
                              <Badge variant="outline" className="text-[10px]">
                                +{figmaResult.frameNames.length - 8} more
                              </Badge>
                            )}
                          </div>
                        )}

                        {figmaResult.colors.length > 0 && (
                          <div className="flex items-center gap-1.5 pt-1">
                            <Palette className="w-3 h-3 text-muted-foreground" />
                            <div className="flex gap-1 flex-wrap">
                              {figmaResult.colors.slice(0, 12).map((color, idx) => (
                                <div
                                  key={idx}
                                  className="w-4 h-4 rounded-sm border border-border"
                                  style={{ backgroundColor: color }}
                                  title={color}
                                  data-testid={`figma-color-${idx}`}
                                />
                              ))}
                              {figmaResult.colors.length > 12 && (
                                <span className="text-[10px] text-muted-foreground self-center">
                                  +{figmaResult.colors.length - 12}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {figmaResult.fonts.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <Type className="w-3 h-3 text-muted-foreground" />
                            <span className="text-[11px] text-muted-foreground">
                              {figmaResult.fonts.join(", ")}
                            </span>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {figmaResult.framePrompts.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">Import Mode</Label>
                        <Select
                          value={selectedFrameIdx !== null ? String(selectedFrameIdx) : "all"}
                          onValueChange={(val) => setSelectedFrameIdx(val === "all" ? null : parseInt(val))}
                        >
                          <SelectTrigger data-testid="select-figma-frame">
                            <SelectValue placeholder="Select frame" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all" data-testid="select-item-all-frames">
                              All frames ({figmaResult.framePrompts.length} pages)
                            </SelectItem>
                            {figmaResult.framePrompts.map((fp, idx) => (
                              <SelectItem key={idx} value={String(idx)} data-testid={`select-item-frame-${idx}`}>
                                {fp.frameName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <Button
                      className="w-full"
                      onClick={handleFigmaGenerate}
                      data-testid="button-generate-from-figma"
                    >
                      <Wand2 className="w-4 h-4 mr-2" />
                      {selectedFrameIdx !== null
                        ? `Generate "${figmaResult.framePrompts[selectedFrameIdx]?.frameName}"`
                        : figmaResult.framePrompts.length > 0
                          ? `Generate All Frames (${figmaResult.framePrompts.length} pages)`
                          : "Generate Code from Figma"
                      }
                    </Button>
                  </div>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function FigmaTokenInline({ onSaved }: { onSaved: () => void }) {
  const [token, setToken] = useState("");
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    if (!token.trim()) return;
    localStorage.setItem(FIGMA_TOKEN_KEY, token.trim());
    setSaved(true);
    setTimeout(() => onSaved(), 500);
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          type="password"
          placeholder="figd_..."
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="text-xs h-8"
          data-testid="input-figma-token-inline"
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={handleSave}
          disabled={!token.trim() || saved}
          className="h-8 text-xs shrink-0"
          data-testid="button-save-figma-token-inline"
        >
          {saved ? (
            <>
              <CheckCircle className="w-3 h-3 mr-1" />
              Saved
            </>
          ) : (
            "Save Token"
          )}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Get your token from <span className="font-medium">Figma &gt; Settings &gt; Personal access tokens</span>
      </p>
    </div>
  );
}
