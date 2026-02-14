import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

interface SandboxFile {
  path: string;
  content: string;
}

interface SandboxConfig {
  projectName: string;
  includeTailwind: boolean;
  includeRouter: boolean;
  includeIcons: boolean;
  customDependencies: Record<string, string>;
}

interface SandboxBootPayload {
  files: Record<string, { file: { contents: string } } | { directory: Record<string, any> }>;
  installCommand: string;
  startCommand: string;
  entryUrl: string;
}

interface SandboxStatus {
  available: boolean;
  reason: string;
  browserSupport: boolean;
  capabilities: string[];
}

class WebContainerSandboxService extends BaseService {
  private static instance: WebContainerSandboxService | undefined;

  private constructor() {
    super("WebContainerSandboxService");
  }

  static getInstance(): WebContainerSandboxService {
    if (!WebContainerSandboxService.instance) {
      WebContainerSandboxService.instance = new WebContainerSandboxService();
    }
    return WebContainerSandboxService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("WebContainer sandbox service initialized");
  }

  protected async doShutdown(): Promise<void> {}

  checkStatus(): SandboxStatus {
    return {
      available: true,
      reason: "WebContainer API available for client-side use",
      browserSupport: true,
      capabilities: [
        "In-browser Node.js runtime",
        "npm package installation",
        "Vite dev server",
        "File system operations",
        "HTTP server",
        "Real-time preview",
      ],
    };
  }

  generateBootPayload(code: string, config: SandboxConfig): SandboxBootPayload {
    const dependencies: Record<string, string> = {
      react: "^18.2.0",
      "react-dom": "^18.2.0",
      ...config.customDependencies,
    };

    const devDependencies: Record<string, string> = {
      "@vitejs/plugin-react": "^4.2.0",
      vite: "^5.0.0",
    };

    if (config.includeTailwind) {
      devDependencies["tailwindcss"] = "^3.4.0";
      devDependencies["postcss"] = "^8.4.0";
      devDependencies["autoprefixer"] = "^10.4.0";
    }

    if (config.includeRouter) {
      dependencies["react-router-dom"] = "^6.20.0";
    }

    if (config.includeIcons) {
      dependencies["lucide-react"] = "^0.300.0";
    }

    const detectedDeps = this.detectDependencies(code);
    for (const dep of detectedDeps) {
      if (!dependencies[dep.name] && !devDependencies[dep.name]) {
        dependencies[dep.name] = dep.version;
      }
    }

    const files: Record<string, any> = {
      "package.json": {
        file: {
          contents: JSON.stringify({
            name: config.projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
            private: true,
            version: "1.0.0",
            type: "module",
            scripts: { dev: "vite", build: "vite build" },
            dependencies,
            devDependencies,
          }, null, 2),
        },
      },
      "vite.config.js": {
        file: {
          contents: `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ plugins: [react()] });\n`,
        },
      },
      "index.html": {
        file: {
          contents: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${config.projectName}</title>\n</head>\n<body>\n  <div id="root"></div>\n  <script type="module" src="/src/main.jsx"></script>\n</body>\n</html>\n`,
        },
      },
      src: {
        directory: {
          "main.jsx": {
            file: {
              contents: `import React from 'react';\nimport ReactDOM from 'react-dom/client';\nimport App from './App';\n${config.includeTailwind ? "import './index.css';\n" : ""}\nReactDOM.createRoot(document.getElementById('root')).render(\n  <React.StrictMode>\n    <App />\n  </React.StrictMode>\n);\n`,
            },
          },
          "App.jsx": {
            file: {
              contents: this.transformForModule(code),
            },
          },
          ...(config.includeTailwind ? {
            "index.css": {
              file: {
                contents: "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n",
              },
            },
          } : {}),
        },
      },
    };

    if (config.includeTailwind) {
      files["tailwind.config.js"] = {
        file: {
          contents: `export default {\n  content: ['./index.html', './src/**/*.{js,jsx}'],\n  theme: { extend: {} },\n  plugins: [],\n};\n`,
        },
      };
      files["postcss.config.js"] = {
        file: {
          contents: `export default {\n  plugins: {\n    tailwindcss: {},\n    autoprefixer: {},\n  },\n};\n`,
        },
      };
    }

    return {
      files,
      installCommand: "npm install",
      startCommand: "npm run dev",
      entryUrl: "/",
    };
  }

  generateFromFiles(sandboxFiles: SandboxFile[], config: SandboxConfig): SandboxBootPayload {
    const mainFile = sandboxFiles.find(f => f.path.includes("App")) || sandboxFiles[0];
    if (!mainFile) {
      return this.generateBootPayload("", config);
    }
    return this.generateBootPayload(mainFile.content, config);
  }

  getClientBootstrapScript(): string {
    return `
async function bootWebContainer(payload) {
  const { WebContainer } = await import('https://esm.sh/@webcontainer/api');
  const wc = await WebContainer.boot();

  await wc.mount(payload.files);

  const installProcess = await wc.spawn('npm', ['install']);
  const installCode = await installProcess.exit;
  if (installCode !== 0) throw new Error('npm install failed with code ' + installCode);

  const devProcess = await wc.spawn('npm', ['run', 'dev']);

  wc.on('server-ready', (port, url) => {
    const iframe = document.getElementById('sandbox-preview');
    if (iframe) iframe.src = url;
    window.postMessage({ type: 'sandbox-ready', url, port }, '*');
  });

  wc.on('error', (err) => {
    window.postMessage({ type: 'sandbox-error', error: err.message }, '*');
  });

  return { wc, devProcess };
}
`;
  }

  private transformForModule(code: string): string {
    let transformed = code;

    transformed = transformed.replace(
      /ReactDOM\.(render|createRoot)\([^)]*\)(\.(render)\([^)]*\))?;?/g, ""
    );
    transformed = transformed.replace(
      /const\s+root\s*=\s*ReactDOM\.createRoot[^;]*;?\s*/g, ""
    );
    transformed = transformed.replace(/root\.render\([^)]*\);?\s*/g, "");

    if (!/^import\s/m.test(transformed)) {
      transformed = `import React, { useState, useEffect, useRef, useMemo, useCallback, useReducer, useContext, createContext } from 'react';\n\n${transformed}`;
    }

    if (!/export\s+default/.test(transformed)) {
      const componentMatch = transformed.match(/(?:function|const)\s+(App|[A-Z]\w+)\s*(?:\(|=)/);
      const mainComponent = componentMatch ? componentMatch[1] : "App";
      transformed = transformed.trim() + `\n\nexport default ${mainComponent};\n`;
    }

    return transformed;
  }

  private detectDependencies(code: string): Array<{ name: string; version: string }> {
    const deps: Array<{ name: string; version: string }> = [];
    const importRegex = /import\s+.*?from\s+['"]([^'"./][^'"]*)['"]/g;
    let match;

    while ((match = importRegex.exec(code)) !== null) {
      const pkgName = match[1].startsWith("@")
        ? match[1].split("/").slice(0, 2).join("/")
        : match[1].split("/")[0];

      if (!["react", "react-dom"].includes(pkgName)) {
        deps.push({ name: pkgName, version: "latest" });
      }
    }

    const knownLibs: Record<string, string> = {
      "axios": "^1.6.0",
      "zustand": "^4.4.0",
      "framer-motion": "^10.16.0",
      "date-fns": "^3.0.0",
      "chart.js": "^4.4.0",
      "react-chartjs-2": "^5.2.0",
      "recharts": "^2.10.0",
    };

    for (const [lib, version] of Object.entries(knownLibs)) {
      if (code.includes(lib) && !deps.find(d => d.name === lib)) {
        deps.push({ name: lib, version });
      }
    }

    return deps;
  }
}

export const webContainerSandboxService = lazyService(() => WebContainerSandboxService.getInstance());
export type { SandboxFile, SandboxConfig, SandboxBootPayload, SandboxStatus };
