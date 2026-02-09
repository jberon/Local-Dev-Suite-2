import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Check, GraduationCap, Moon, Sun, Keyboard } from "lucide-react";

type ExperienceLevel = "beginner" | "intermediate" | "advanced";

const SHORTCUTS = [
  { keys: ["Ctrl/Cmd", "N"], description: "New project" },
  { keys: ["Ctrl/Cmd", "S"], description: "Save project" },
  { keys: ["Ctrl/Cmd", "K"], description: "Command palette" },
  { keys: ["Ctrl/Cmd", ","], description: "Open settings" },
];

interface InterfaceTabProps {
  experienceLevel: ExperienceLevel;
  setExperienceLevel: (level: ExperienceLevel) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
  saveInterfaceSettings: () => void;
}

export function InterfaceTab({
  experienceLevel,
  setExperienceLevel,
  isDarkMode,
  toggleTheme,
  saveInterfaceSettings,
}: InterfaceTabProps) {
  return (
    <div className="space-y-4" data-testid="section-interface">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GraduationCap className="w-4 h-4" />
            Experience Level
          </CardTitle>
          <CardDescription>
            Control which features are visible. Higher levels unlock more advanced tools.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(["beginner", "intermediate", "advanced"] as const).map(lvl => (
            <div
              key={lvl}
              className={`flex items-center justify-between gap-4 p-3 rounded-md border cursor-pointer hover-elevate ${experienceLevel === lvl ? 'border-primary bg-primary/5' : ''}`}
              onClick={() => setExperienceLevel(lvl)}
              data-testid={`option-level-${lvl}`}
            >
              <div>
                <p className="text-sm font-medium capitalize">{lvl}</p>
                <p className="text-xs text-muted-foreground">
                  {lvl === "beginner" && "Essential features only - prompt, preview, deploy"}
                  {lvl === "intermediate" && "Planning, file explorer, testing, dream team"}
                  {lvl === "advanced" && "All features unlocked - intelligence, parallel execution"}
                </p>
              </div>
              {experienceLevel === lvl && <Check className="w-4 h-4 text-primary" />}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {isDarkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            Appearance
          </CardTitle>
          <CardDescription>
            Toggle between light and dark mode for the interface.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium" data-testid="text-current-theme">
                {isDarkMode ? "Dark Mode" : "Light Mode"}
              </p>
              <p className="text-xs text-muted-foreground">
                {isDarkMode ? "Using dark color scheme" : "Using light color scheme"}
              </p>
            </div>
            <Switch
              checked={isDarkMode}
              onCheckedChange={toggleTheme}
              data-testid="switch-settings-dark-mode"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Keyboard className="w-4 h-4" />
            Keyboard Shortcuts
          </CardTitle>
          <CardDescription>
            Quick access keys to speed up your workflow.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {SHORTCUTS.map((shortcut, idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 py-1.5" data-testid={`shortcut-row-${idx}`}>
                <span className="text-sm text-muted-foreground">{shortcut.description}</span>
                <div className="flex items-center gap-1">
                  {shortcut.keys.map((key, kidx) => (
                    <span key={kidx}>
                      <Badge variant="secondary" className="font-mono text-xs">{key}</Badge>
                      {kidx < shortcut.keys.length - 1 && <span className="text-xs text-muted-foreground mx-0.5">+</span>}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={saveInterfaceSettings} data-testid="button-save-interface">
          Save Interface Settings
        </Button>
      </div>
    </div>
  );
}
