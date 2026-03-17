import { useRef, useEffect } from "react";
import { User, Sparkles, FileCode } from "lucide-react";
import type { Message, DataModel, DreamTeamDiscussion, DreamTeamSettings as DreamTeamSettingsType } from "@shared/schema";
import { DreamTeamInlineCard } from "./dream-team-inline-card";
import { GenerationWizard } from "./generation-wizard";
import { type Attachment } from "@/hooks/use-file-attachments";
import { ActionGroupRow, type Action } from "./action-group-row";
import { StatusIndicator } from "./status-indicator";
import { DeepBuildDashboard } from "./deep-build-dashboard";
import { BuildModeProgressBadge } from "./build-mode-progress";
import { type AgentMode } from "./plan-build-mode-toggle";
import { QualityScorecard } from "./quality-scorecard";
import { useIsMobile } from "@/hooks/use-mobile";
import { FormattedMessageContent, SuggestionChips, getStatusFromPhase } from "./chat/message-content";
import { ChatInputForm } from "./chat/chat-input-form";

interface QueueStatus {
  pending: number;
  active: number;
  maxQueueSize?: number;
  utilizationPercent?: number;
  isOverloaded?: boolean;
  isFull?: boolean;
}

interface ChatPanelProps {
  messages: Message[];
  isLoading: boolean;
  loadingPhase?: string | null;
  currentActions?: Action[];
  onSendMessage: (content: string, dataModel?: DataModel, attachments?: Attachment[], temperature?: number) => void;
  llmConnected: boolean | null;
  onCheckConnection: () => void;
  queueStatus?: QueueStatus | null;
  agentMode?: AgentMode;
  onAgentModeChange?: (mode: AgentMode) => void;
  isModeDisabled?: boolean;
  completedDiscussions?: DreamTeamDiscussion[];
  dreamTeamSettings?: DreamTeamSettingsType;
  onViewTeamDiscussion?: () => void;
  isBuilding?: boolean;
  projectId?: string | null;
  externalPrompt?: string;
  onQueueTask?: (title: string, description?: string) => void;
  onPromptChange?: (text: string) => void;
}

export function ChatPanel({ messages, isLoading, loadingPhase, currentActions, onSendMessage, llmConnected, onCheckConnection, queueStatus, agentMode = "build", onAgentModeChange, isModeDisabled = false, completedDiscussions, dreamTeamSettings, onViewTeamDiscussion, isBuilding = false, projectId, externalPrompt, onQueueTask, onPromptChange }: ChatPanelProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  return (
    <div className="flex flex-col h-full bg-background/50">
      {messages.length === 0 && !isBuilding ? (
        <GenerationWizard
          onGenerate={onSendMessage}
          isGenerating={isLoading}
          llmConnected={llmConnected}
          onCheckConnection={onCheckConnection}
        />
      ) : (
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto py-8 px-5 space-y-8">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className="animate-in fade-in slide-up"
                style={{ animationDelay: `${index * 50}ms` }}
                data-testid={`message-${message.role}-${message.id}`}
              >
                {message.role === "user" ? (
                  <div className="flex gap-3 items-start">
                    <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-secondary/60 flex items-center justify-center" data-testid={`avatar-user-${message.id}`}>
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 pt-0.5">
                      <p className="text-sm font-medium text-foreground leading-relaxed" data-testid={`text-user-message-${message.id}`}>
                        {message.content}
                      </p>
                      {message.attachments && message.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2" data-testid={`attachments-${message.id}`}>
                          {message.attachments.map((attachment) => (
                            <div key={attachment.id} className="flex items-center gap-2 p-2 rounded-md border bg-muted/30">
                              {attachment.type.startsWith("image/") && attachment.preview ? (
                                <img 
                                  src={attachment.preview} 
                                  alt={attachment.name}
                                  className="w-12 h-12 rounded object-cover"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded bg-muted flex items-center justify-center">
                                  <FileCode className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                              <span className="text-xs text-muted-foreground truncate max-w-[100px]" title={attachment.name}>
                                {attachment.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground mt-1" data-testid={`text-timestamp-${message.id}`}>
                        {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center" data-testid={`avatar-assistant-${message.id}`}>
                        <Sparkles className="h-4 w-4 text-primary" />
                      </div>
                      <span className="text-xs text-muted-foreground" data-testid={`text-timestamp-${message.id}`}>
                        {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {message.actions && message.actions.length > 0 && (
                      <div className="pl-9">
                        <ActionGroupRow 
                          actions={message.actions as Action[]} 
                          data-testid={`action-group-${message.id}`}
                        />
                      </div>
                    )}
                    {message.content && (
                      <div className="pl-9 space-y-2" data-testid={`text-assistant-message-${message.id}`}>
                        <FormattedMessageContent content={message.content} />
                      </div>
                    )}
                    {index === messages.length - 1 && !isLoading && message.content && projectId && (
                      <div className="pl-9 mt-2" data-testid="quality-scorecard-container">
                        <QualityScorecard projectId={projectId} />
                      </div>
                    )}
                    {index === messages.length - 1 && !isLoading && message.content && (
                      <SuggestionChips onSend={onSendMessage} />
                    )}
                  </div>
                )}
              </div>
            ))}
            
            {completedDiscussions && dreamTeamSettings && completedDiscussions.length > 0 && (
              <div className="space-y-3">
                {completedDiscussions.slice(0, 3).map((disc) => (
                  <div key={disc.id} className="animate-in fade-in slide-up">
                    <div className="pl-9">
                      <DreamTeamInlineCard
                        discussion={disc}
                        settings={dreamTeamSettings}
                        onViewDiscussion={onViewTeamDiscussion || (() => {})}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {isLoading && (
              <div className="animate-in fade-in slide-up space-y-3" data-testid="message-loading">
                <div className="flex items-center gap-2">
                  <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                  </div>
                </div>
                <div className="pl-9 space-y-2">
                  {currentActions && currentActions.length > 0 && (
                    <ActionGroupRow 
                      actions={currentActions}
                      data-testid="action-group-current"
                    />
                  )}
                  <BuildModeProgressBadge
                    buildMode={localStorage.getItem("localforge-build-mode")}
                    isGenerating={isLoading}
                  />
                  <DeepBuildDashboard
                    generationPhase={loadingPhase || null}
                    isGenerating={isLoading}
                  />
                  <StatusIndicator 
                    status={getStatusFromPhase(loadingPhase)}
                    text={loadingPhase || undefined}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {messages.length > 0 && (
        <>
          {llmConnected === false && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border-t border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs" data-testid="chat-offline-notice">
              <span>AI is offline. You can still browse your project, but generation requires a connection.</span>
            </div>
          )}
          <ChatInputForm
            isLoading={isLoading}
            onSendMessage={onSendMessage}
            queueStatus={queueStatus}
            agentMode={agentMode}
            onAgentModeChange={onAgentModeChange}
            isModeDisabled={isModeDisabled}
            isMobile={isMobile}
            externalPrompt={externalPrompt}
            disabled={llmConnected === false}
            onQueueTask={onQueueTask}
            onPromptChange={onPromptChange}
            showQueueOption={isLoading && !!onQueueTask}
          />
        </>
      )}
    </div>
  );
}
