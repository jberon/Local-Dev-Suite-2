import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

type ExportFormat = "vite" | "cra" | "static" | "docker";

interface ExportConfig {
  format: ExportFormat;
  projectName: string;
  includeDockerfile: boolean;
  includeReadme: boolean;
  includeTailwind: boolean;
  includeTypeScript: boolean;
}

interface ExportFile {
  path: string;
  content: string;
}

interface ExportResult {
  files: ExportFile[];
  totalFiles: number;
  format: ExportFormat;
  instructions: string;
}

class ExportPipelineService extends BaseService {
  private static instance: ExportPipelineService | undefined;

  private constructor() {
    super("ExportPipelineService");
  }

  static getInstance(): ExportPipelineService {
    if (!ExportPipelineService.instance) {
      ExportPipelineService.instance = new ExportPipelineService();
    }
    return ExportPipelineService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Export pipeline service initialized");
  }

  protected async doShutdown(): Promise<void> {}

  exportProject(code: string, config: ExportConfig): ExportResult {
    switch (config.format) {
      case "vite":
        return this.exportViteProject(code, config);
      case "static":
        return this.exportStaticSite(code, config);
      case "docker":
        return this.exportDockerProject(code, config);
      default:
        return this.exportViteProject(code, config);
    }
  }

  private exportViteProject(code: string, config: ExportConfig): ExportResult {
    const safeName = config.projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const files: ExportFile[] = [];

    files.push({
      path: "package.json",
      content: JSON.stringify({
        name: safeName,
        private: true,
        version: "1.0.0",
        type: "module",
        scripts: {
          dev: "vite",
          build: "vite build",
          preview: "vite preview",
        },
        dependencies: {
          react: "^18.2.0",
          "react-dom": "^18.2.0",
        },
        devDependencies: {
          "@vitejs/plugin-react": "^4.2.0",
          vite: "^5.0.0",
          ...(config.includeTailwind ? {
            tailwindcss: "^3.4.0",
            postcss: "^8.4.0",
            autoprefixer: "^10.4.0",
          } : {}),
        },
      }, null, 2),
    });

    files.push({
      path: "vite.config.js",
      content: `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true,
  },
})
`,
    });

    files.push({
      path: "index.html",
      content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${config.projectName}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`,
    });

    const { appCode, mainCode } = this.transformCodeForVite(code, config.projectName);

    files.push({ path: "src/main.jsx", content: mainCode });
    files.push({ path: "src/App.jsx", content: appCode });

    files.push({
      path: "src/index.css",
      content: config.includeTailwind
        ? `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n\nbody {\n  margin: 0;\n  font-family: system-ui, -apple-system, sans-serif;\n}\n`
        : `body {\n  margin: 0;\n  font-family: system-ui, -apple-system, sans-serif;\n}\n`,
    });

    if (config.includeTailwind) {
      files.push({
        path: "tailwind.config.js",
        content: `/** @type {import('tailwindcss').Config} */\nexport default {\n  content: ['./index.html', './src/**/*.{js,jsx}'],\n  theme: { extend: {} },\n  plugins: [],\n}\n`,
      });
      files.push({
        path: "postcss.config.js",
        content: `export default {\n  plugins: {\n    tailwindcss: {},\n    autoprefixer: {},\n  },\n}\n`,
      });
    }

    if (config.includeDockerfile) {
      files.push({
        path: "Dockerfile",
        content: `FROM node:20-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:alpine\nCOPY --from=build /app/dist /usr/share/nginx/html\nEXPOSE 80\nCMD ["nginx", "-g", "daemon off;"]\n`,
      });
      files.push({
        path: ".dockerignore",
        content: `node_modules\ndist\n.git\n`,
      });
    }

    if (config.includeReadme) {
      files.push({
        path: "README.md",
        content: this.generateReadme(config),
      });
    }

    files.push({ path: ".gitignore", content: `node_modules\ndist\n.env\n*.local\n` });

    return {
      files,
      totalFiles: files.length,
      format: "vite",
      instructions: `## Setup\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\nOpen http://localhost:3000 in your browser.\n\n## Build for Production\n\n\`\`\`bash\nnpm run build\n\`\`\`\n\nThe built files will be in the \`dist/\` directory.${config.includeDockerfile ? "\n\n## Docker\n\n```bash\ndocker build -t " + safeName + " .\ndocker run -p 80:80 " + safeName + "\n```" : ""}`,
    };
  }

  private exportStaticSite(code: string, config: ExportConfig): ExportResult {
    const files: ExportFile[] = [];

    files.push({
      path: "index.html",
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${config.projectName}</title>
  ${config.includeTailwind ? '<script src="https://cdn.tailwindcss.com"></script>' : ''}
  <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
    * { box-sizing: border-box; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
${code}
  </script>
</body>
</html>`,
    });

    if (config.includeReadme) {
      files.push({ path: "README.md", content: this.generateReadme(config) });
    }

    return {
      files,
      totalFiles: files.length,
      format: "static",
      instructions: "Open `index.html` in any browser. For deployment, upload to any static hosting service (Netlify, Vercel, GitHub Pages).",
    };
  }

  private exportDockerProject(code: string, config: ExportConfig): ExportResult {
    const viteResult = this.exportViteProject(code, { ...config, includeDockerfile: true });
    return { ...viteResult, format: "docker" };
  }

  private transformCodeForVite(code: string, projectName: string): { appCode: string; mainCode: string } {
    let appCode = code;

    appCode = appCode.replace(/ReactDOM\.(render|createRoot)\([^)]*\)(\.(render)\([^)]*\))?;?/g, "");
    appCode = appCode.replace(/const\s+root\s*=\s*ReactDOM\.createRoot[^;]*;?\s*/g, "");
    appCode = appCode.replace(/root\.render\([^)]*\);?\s*/g, "");

    const hasDefaultExport = /export\s+default/.test(appCode);
    const componentMatch = appCode.match(/(?:function|const)\s+(App|[A-Z]\w+)\s*(?:\(|=)/);
    const mainComponent = componentMatch ? componentMatch[1] : "App";

    if (!hasDefaultExport) {
      appCode = appCode.trim() + `\n\nexport default ${mainComponent};\n`;
    }

    const mainCode = `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
`;

    return { appCode, mainCode };
  }

  private generateReadme(config: ExportConfig): string {
    return `# ${config.projectName}

Generated by [LocalForge](https://localforge.dev) - Privacy-First AI App Builder

## Getting Started

${config.format === "static" ? `Simply open \`index.html\` in your browser.` : `\`\`\`bash
npm install
npm run dev
\`\`\``}

## Tech Stack

- React 18
${config.includeTailwind ? "- Tailwind CSS\n" : ""}${config.format === "vite" ? "- Vite 5\n" : ""}

${config.includeDockerfile ? `## Docker

\`\`\`bash
docker build -t ${config.projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-")} .
docker run -p 80:80 ${config.projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-")}
\`\`\`
` : ""}

## License

MIT
`;
  }
}

export const exportPipelineService = lazyService(() => ExportPipelineService.getInstance());
export type { ExportFormat, ExportConfig, ExportFile, ExportResult };
