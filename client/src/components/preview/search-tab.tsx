import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, FileCode } from "lucide-react";
import type { GeneratedFile } from "@shared/schema";

export interface SearchResult {
  file: string;
  line: number;
  content: string;
  match: string;
}

interface SearchTabContentProps {
  codeSearchQuery: string;
  codeSearchResults: SearchResult[];
  generatedFiles: GeneratedFile[];
  onSearchChange: (query: string) => void;
  onResultClick: (result: SearchResult) => void;
}

export function SearchTabContent({
  codeSearchQuery,
  codeSearchResults,
  generatedFiles,
  onSearchChange,
  onResultClick,
}: SearchTabContentProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSearchChange(e.target.value);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search in all files..."
            value={codeSearchQuery}
            onChange={handleChange}
            className="flex-1"
            data-testid="input-code-search"
          />
          {codeSearchResults.length > 0 && (
            <Badge variant="secondary">{codeSearchResults.length} results</Badge>
          )}
        </div>
      </div>
      <ScrollArea className="flex-1">
        {codeSearchResults.length > 0 ? (
          <div className="divide-y">
            {codeSearchResults.map((result, i) => (
              <div
                key={i}
                className="p-3 hover-elevate cursor-pointer"
                onClick={() => onResultClick(result)}
                data-testid={`search-result-${i}`}
              >
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <FileCode className="h-3 w-3" />
                  <span className="font-medium">{result.file}</span>
                  <span>Line {result.line}</span>
                </div>
                <pre className="text-sm font-mono truncate">{result.content}</pre>
              </div>
            ))}
          </div>
        ) : codeSearchQuery.length >= 2 ? (
          <div className="flex items-center justify-center h-48 text-muted-foreground">
            No results found for "{codeSearchQuery}"
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <Search className="h-8 w-8 mb-2" />
            <p className="text-sm">Enter at least 2 characters to search</p>
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
