export interface ChangeSummary {
  jobId: string;
  totalFiles: number;
  totalLines: number;
  fileBreakdown: Array<{ path: string; lines: number; type: string }>;
  featuresSummary: string;
  techStack: string[];
}

export class ChangeSummaryService {
  generateSummary(jobId: string, files: Array<{ path: string; content: string }>, prompt: string): ChangeSummary {
    const fileBreakdown = files.map(f => ({
      path: f.path,
      lines: f.content.split('\n').length,
      type: this.classifyFileType(f.path),
    }));

    const totalLines = fileBreakdown.reduce((sum, f) => sum + f.lines, 0);
    const techStack = this.detectTechStack(files);
    const featuresSummary = this.summarizeFeatures(files, prompt);

    return {
      jobId,
      totalFiles: files.length,
      totalLines,
      fileBreakdown,
      featuresSummary,
      techStack,
    };
  }

  private classifyFileType(path: string): string {
    if (path.endsWith('.tsx') || path.endsWith('.jsx')) return 'component';
    if (path.endsWith('.ts') || path.endsWith('.js')) return 'logic';
    if (path.endsWith('.css') || path.endsWith('.scss')) return 'style';
    if (path.endsWith('.json')) return 'config';
    if (path.endsWith('.html')) return 'markup';
    if (path.endsWith('.md')) return 'documentation';
    if (path.endsWith('.test.ts') || path.endsWith('.spec.ts')) return 'test';
    return 'other';
  }

  private detectTechStack(files: Array<{ path: string; content: string }>): string[] {
    const stack = new Set<string>();
    const allContent = files.map(f => f.content).join('\n').toLowerCase();

    if (allContent.includes('react') || files.some(f => f.path.endsWith('.tsx') || f.path.endsWith('.jsx'))) stack.add('React');
    if (allContent.includes('typescript') || files.some(f => f.path.endsWith('.ts'))) stack.add('TypeScript');
    if (allContent.includes('tailwind')) stack.add('Tailwind CSS');
    if (allContent.includes('express')) stack.add('Express');
    if (allContent.includes('drizzle')) stack.add('Drizzle ORM');
    if (allContent.includes('postgresql') || allContent.includes('postgres')) stack.add('PostgreSQL');
    if (allContent.includes('zod')) stack.add('Zod');

    return Array.from(stack);
  }

  private summarizeFeatures(files: Array<{ path: string; content: string }>, prompt: string): string {
    const types = files.map(f => this.classifyFileType(f.path));
    const componentCount = types.filter(t => t === 'component').length;
    const logicCount = types.filter(t => t === 'logic').length;
    const testCount = types.filter(t => t === 'test').length;

    const parts: string[] = [];
    if (componentCount > 0) parts.push(`${componentCount} UI component${componentCount > 1 ? 's' : ''}`);
    if (logicCount > 0) parts.push(`${logicCount} logic file${logicCount > 1 ? 's' : ''}`);
    if (testCount > 0) parts.push(`${testCount} test file${testCount > 1 ? 's' : ''}`);

    if (parts.length === 0) return `Generated code for: ${prompt.slice(0, 100)}`;
    return `Created ${parts.join(', ')} for: ${prompt.slice(0, 80)}`;
  }
}

export const changeSummaryService = new ChangeSummaryService();
