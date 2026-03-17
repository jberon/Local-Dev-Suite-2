import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Loader2, Mic, MicOff, Paperclip, Puzzle, ArrowUp, Paintbrush, ClipboardList } from "lucide-react";
import type { DataModel } from "@shared/schema";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { useFileAttachments, type Attachment } from "@/hooks/use-file-attachments";
import { AttachmentPreview, DropZoneOverlay } from "../attachment-preview";
import { PlanBuildModeToggle, type AgentMode } from "../plan-build-mode-toggle";
import { DesignKeywordPicker, type DesignKeyword } from "../design-keyword-picker";
import { IntegrationsPanel, getEnabledIntegrationPrompt } from "../integrations-panel";

interface QueueStatus {
  pending: number;
  active: number;
  maxQueueSize?: number;
  utilizationPercent?: number;
  isOverloaded?: boolean;
  isFull?: boolean;
}

interface ChatInputFormProps {
  isLoading: boolean;
  onSendMessage: (content: string, dataModel?: DataModel, attachments?: Attachment[], temperature?: number) => void;
  queueStatus?: QueueStatus | null;
  agentMode?: AgentMode;
  onAgentModeChange?: (mode: AgentMode) => void;
  isModeDisabled?: boolean;
  isMobile: boolean;
  externalPrompt?: string;
  disabled?: boolean;
  onQueueTask?: (title: string, description?: string) => void;
  showQueueOption?: boolean;
  onPromptChange?: (text: string) => void;
}

export function ChatInputForm({
  isLoading,
  onSendMessage,
  queueStatus,
  agentMode = "build",
  onAgentModeChange,
  isModeDisabled = false,
  isMobile,
  externalPrompt,
  disabled = false,
  onQueueTask,
  showQueueOption = false,
  onPromptChange,
}: ChatInputFormProps) {
  const [input, setInput] = useState("");
  const [selectedKeywords, setSelectedKeywords] = useState<DesignKeyword[]>([]);
  const [showKeywords, setShowKeywords] = useState(false);
  const [showIntegrations, setShowIntegrations] = useState(false);
  const [enabledIntegrations, setEnabledIntegrations] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (externalPrompt) {
      setInput(externalPrompt);
    }
  }, [externalPrompt]);

  useEffect(() => {
    onPromptChange?.(input);
  }, [input, onPromptChange]);

  const handleTranscript = useCallback((transcript: string) => {
    setInput((prev) => prev + (prev ? " " : "") + transcript);
  }, []);

  const { isListening, isSupported, toggleListening, error: speechError } = useSpeechRecognition(handleTranscript);

  const {
    attachments,
    error: attachmentError,
    isDragging,
    fileInputRef,
    removeAttachment,
    clearAttachments,
    openFilePicker,
    handleFileInputChange,
    dragHandlers,
    acceptString,
    hasAttachments,
  } = useFileAttachments();

  const handleToggleIntegration = useCallback((id: string) => {
    setEnabledIntegrations(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((input.trim() || hasAttachments) && !isLoading && !disabled) {
      let finalPrompt = input.trim();
      if (enabledIntegrations.length > 0) {
        const enhancement = getEnabledIntegrationPrompt(enabledIntegrations);
        if (enhancement) {
          finalPrompt += "\n\n" + enhancement;
        }
      }
      onSendMessage(finalPrompt, undefined, attachments.length > 0 ? attachments : undefined);
      setInput("");
      clearAttachments();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit(e);
    } else if (e.key === "Escape") {
      e.preventDefault();
      textareaRef.current?.blur();
      setInput("");
    }
  };

  if (isMobile) {
    return (
      <div className="border-t bg-background" data-testid="mobile-chat-input">
        <div className="px-3 pt-2 pb-1">
          <form onSubmit={handleSubmit}>
            {hasAttachments && (
              <div className="mb-2">
                <AttachmentPreview
                  attachments={attachments}
                  onRemove={removeAttachment}
                  compact
                />
              </div>
            )}
            {showKeywords && (
              <div className="mb-3 p-3 rounded-xl border bg-muted/30 backdrop-blur-sm">
                <DesignKeywordPicker
                  selectedKeywords={selectedKeywords}
                  onKeywordsChange={setSelectedKeywords}
                  compact
                />
              </div>
            )}
            {showIntegrations && (
              <div className="mb-3">
                <IntegrationsPanel
                  enabledIntegrations={enabledIntegrations}
                  onToggle={handleToggleIntegration}
                  compact
                />
              </div>
            )}
            <div className="rounded-xl border bg-muted/30 overflow-visible" {...dragHandlers}>
              <DropZoneOverlay isDragging={isDragging} />
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={acceptString}
                onChange={handleFileInputChange}
                className="hidden"
                data-testid="input-file-attachment"
              />
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe what you want to change..."
                className="resize-none border-0 bg-transparent text-sm focus-visible:ring-0 shadow-none min-h-[44px]"
                rows={2}
                disabled={isLoading || disabled}
                data-testid="input-chat"
              />
              <div className="flex items-center justify-between px-2 pb-2">
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => setShowIntegrations(!showIntegrations)}
                    disabled={isLoading}
                    className={`toggle-elevate ${showIntegrations || enabledIntegrations.length > 0 ? "toggle-elevated" : ""}`}
                    data-testid="button-integrations"
                  >
                    <Puzzle className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => setShowKeywords(!showKeywords)}
                    disabled={isLoading}
                    className={`toggle-elevate ${showKeywords || selectedKeywords.length > 0 ? "toggle-elevated" : ""}`}
                    data-testid="button-design-keywords"
                  >
                    <Paintbrush className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={openFilePicker}
                    disabled={isLoading}
                    data-testid="button-attach-file"
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  {isSupported && (
                    <Button
                      type="button"
                      size="icon"
                      variant={isListening ? "default" : "ghost"}
                      onClick={toggleListening}
                      disabled={isLoading}
                      className={isListening ? "bg-red-500 animate-pulse" : ""}
                      data-testid="button-voice-input"
                    >
                      {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </Button>
                  )}
                </div>
                <Button
                  type="submit"
                  size="icon"
                  disabled={(!input.trim() && !hasAttachments) || isLoading || disabled || queueStatus?.isFull}
                  className="rounded-full"
                  data-testid="button-send"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            {onAgentModeChange && (
              <div className="flex items-center justify-center gap-1 mt-2">
                <PlanBuildModeToggle
                  mode={agentMode}
                  onModeChange={onAgentModeChange}
                  disabled={isModeDisabled}
                />
              </div>
            )}
            {speechError && (
              <p className="text-sm text-destructive mt-1.5 text-center">{speechError}</p>
            )}
            {attachmentError && (
              <p className="text-sm text-destructive mt-1.5 text-center">{attachmentError}</p>
            )}
            {queueStatus?.isOverloaded && (
              <p className="text-sm text-amber-600 dark:text-amber-400 mt-1.5 text-center" data-testid="text-queue-warning">
                {queueStatus.isFull
                  ? "Queue is full - please wait"
                  : `Queue ${queueStatus.utilizationPercent}% full`}
              </p>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-3xl mx-auto p-4">
        <form onSubmit={handleSubmit}>
          {hasAttachments && (
            <div className="mb-3">
              <AttachmentPreview
                attachments={attachments}
                onRemove={removeAttachment}
                compact
              />
            </div>
          )}
          {showKeywords && (
            <div className="mb-3 p-3 rounded-xl border bg-muted/30 backdrop-blur-sm">
              <DesignKeywordPicker
                selectedKeywords={selectedKeywords}
                onKeywordsChange={setSelectedKeywords}
                compact
              />
            </div>
          )}
          {showIntegrations && (
            <div className="mb-3">
              <IntegrationsPanel
                enabledIntegrations={enabledIntegrations}
                onToggle={handleToggleIntegration}
                compact
              />
            </div>
          )}
          <div className="relative" {...dragHandlers}>
            <DropZoneOverlay isDragging={isDragging} />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={acceptString}
              onChange={handleFileInputChange}
              className="hidden"
              data-testid="input-file-attachment"
            />
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe what you want to change... (drop files here)"
              className="resize-none pr-32 text-sm"
              rows={3}
              disabled={isLoading || disabled}
              data-testid="input-chat"
            />
            <div className="absolute right-2 bottom-2 flex items-center gap-1">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setShowIntegrations(!showIntegrations)}
                disabled={isLoading}
                className={`toggle-elevate ${showIntegrations || enabledIntegrations.length > 0 ? "toggle-elevated text-primary" : ""}`}
                data-testid="button-integrations"
                title="Add integrations"
              >
                <Puzzle className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setShowKeywords(!showKeywords)}
                disabled={isLoading}
                className={`toggle-elevate ${showKeywords || selectedKeywords.length > 0 ? "toggle-elevated text-primary" : ""}`}
                data-testid="button-design-keywords"
                title="Design style keywords"
              >
                <Paintbrush className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={openFilePicker}
                disabled={isLoading}
                data-testid="button-attach-file"
              >
                <Paperclip className="h-4 w-4" />
              </Button>
              {isSupported && (
                <Button
                  type="button"
                  size="icon"
                  variant={isListening ? "default" : "ghost"}
                  onClick={toggleListening}
                  disabled={isLoading}
                  className={isListening ? "bg-red-500 hover:bg-red-600 animate-pulse" : ""}
                  data-testid="button-voice-input"
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </Button>
              )}
              {showQueueOption && onQueueTask && input.trim() && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    onQueueTask(input.trim());
                    setInput("");
                  }}
                  disabled={!input.trim()}
                  data-testid="button-queue-task"
                  title="Queue as task for later"
                  className="text-purple-400 hover:text-purple-300"
                >
                  <ClipboardList className="h-4 w-4" />
                </Button>
              )}
              <Button
                type="submit"
                size="icon"
                disabled={(!input.trim() && !hasAttachments) || isLoading || disabled || queueStatus?.isFull}
                data-testid="button-send"
                title={queueStatus?.isFull ? "Queue is full - please wait" : queueStatus?.isOverloaded ? `Queue ${queueStatus.utilizationPercent}% full` : "Send message"}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between mt-2.5">
            <p className="text-sm text-muted-foreground">
              {isListening ? (
                <span className="text-red-500">Listening... Click mic to stop</span>
              ) : (
                "Enter to send \u00B7 Shift+Enter for new line"
              )}
            </p>
            {onAgentModeChange && (
              <PlanBuildModeToggle
                mode={agentMode}
                onModeChange={onAgentModeChange}
                disabled={isModeDisabled}
              />
            )}
          </div>
          {speechError && (
            <p className="text-sm text-destructive mt-1.5 text-center">{speechError}</p>
          )}
          {attachmentError && (
            <p className="text-sm text-destructive mt-1.5 text-center">{attachmentError}</p>
          )}
          {queueStatus?.isOverloaded && (
            <p className="text-sm text-amber-600 dark:text-amber-400 mt-1.5 text-center" data-testid="text-queue-warning">
              {queueStatus.isFull
                ? "Request queue is full - please wait before sending more"
                : `Queue ${queueStatus.utilizationPercent}% full (${queueStatus.pending}/${queueStatus.maxQueueSize})`}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
