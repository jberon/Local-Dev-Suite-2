import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, BookOpen, Network } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { GuideTab } from "@/components/documentation/guide-tab";
import { ArchitectureTab } from "@/components/documentation/architecture-tab";

interface DocumentationPageProps {
  onBack: () => void;
}

export function DocumentationPage({ onBack }: DocumentationPageProps) {
  const [activeTab, setActiveTab] = useState("guide");

  return (
    <div className="p-6 max-w-[800px] mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            data-testid="button-docs-back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-semibold text-foreground" data-testid="text-docs-title">
            Documentation
          </h1>
        </div>
        <ThemeToggle />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="guide" className="gap-2" data-testid="tab-docs-guide">
            <BookOpen className="h-4 w-4" />
            Guide
          </TabsTrigger>
          <TabsTrigger value="architecture" className="gap-2" data-testid="tab-docs-architecture">
            <Network className="h-4 w-4" />
            Architecture
          </TabsTrigger>
        </TabsList>

        <TabsContent value="guide">
          <GuideTab />
        </TabsContent>

        <TabsContent value="architecture">
          <ArchitectureTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
