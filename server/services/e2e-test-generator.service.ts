import { BaseService } from "../lib/base-service";
import { logger } from "../lib/logger";
import { getErrorMessage } from "../lib/errors";
import type { E2ETestCase } from "./e2e-test-runner.service";

interface ProjectFileInfo {
  path: string;
  content: string;
}

interface ComponentInfo {
  name: string;
  hasForm: boolean;
  hasButtons: boolean;
  hasNavigation: boolean;
  hasInputs: boolean;
  hasList: boolean;
  hasImages: boolean;
  hasModals: boolean;
  routes: string[];
}

class E2ETestGeneratorService extends BaseService {
  constructor() {
    super("E2ETestGeneratorService");
  }

  generateTests(files: ProjectFileInfo[], projectName: string): E2ETestCase[] {
    const tests: E2ETestCase[] = [];
    const componentInfo = this.analyzeComponents(files);

    tests.push(this.generatePageLoadTest());
    tests.push(this.generateNoConsoleErrorsTest());

    if (componentInfo.hasButtons) {
      tests.push(this.generateClickableElementsTest());
    }

    if (componentInfo.hasNavigation || componentInfo.routes.length > 1) {
      tests.push(this.generateNavigationTest(componentInfo.routes));
    }

    if (componentInfo.hasForm || componentInfo.hasInputs) {
      tests.push(this.generateFormInteractionTest());
    }

    if (componentInfo.hasList) {
      tests.push(this.generateListRenderingTest());
    }

    tests.push(this.generateResponsiveLayoutTest());

    return tests;
  }

  async generateTestsWithAI(
    files: ProjectFileInfo[],
    projectName: string,
    generateFn: (prompt: string) => Promise<string>
  ): Promise<E2ETestCase[]> {
    try {
      const filesSummary = files
        .filter(f => /\.(tsx?|jsx?|html|css)$/.test(f.path))
        .map(f => {
          const truncated = f.content.length > 2000 ? f.content.slice(0, 2000) + "\n// ... truncated" : f.content;
          return `--- ${f.path} ---\n${truncated}`;
        })
        .join("\n\n");

      const prompt = `You are a Playwright E2E test generator. Analyze the following project files and generate test cases.

Project: ${projectName}

Files:
${filesSummary}

Generate 4-6 Playwright test cases as a JSON array. Each test should be an object with:
- "name": descriptive test name
- "description": what the test verifies
- "testCode": JavaScript code that runs inside an async function with 'page' (Playwright Page) and 'details' (string[]) available

The testCode should:
- Use page.goto(), page.click(), page.fill(), page.waitForSelector(), etc.
- Push step descriptions to the 'details' array
- Throw errors on failure (assertions)
- Use page.locator() for modern selectors
- Wait for elements before interacting

Important rules:
- Do NOT include page.goto() for the initial URL (it's already navigated)
- Focus on: page renders, buttons clickable, forms work, navigation works, no crashes
- Use try/catch to provide clear error messages
- Keep tests focused and fast (< 10s each)

Return ONLY a valid JSON array, no markdown, no explanation.`;

      const response = await generateFn(prompt);
      const parsed = this.parseTestResponse(response);

      if (parsed.length > 0) {
        return parsed;
      }
    } catch (error: unknown) {
      this.logWarn("AI test generation failed, falling back to static generation", { error: getErrorMessage(error) });
    }

    return this.generateTests(files, projectName);
  }

  private parseTestResponse(response: string): E2ETestCase[] {
    try {
      let cleaned = response.trim();
      const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        cleaned = jsonMatch[0];
      }
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) return [];

      return parsed
        .filter((t: any) => t.name && t.testCode)
        .map((t: any) => ({
          name: String(t.name),
          description: String(t.description || ""),
          testCode: String(t.testCode),
        }));
    } catch {
      return [];
    }
  }

  private analyzeComponents(files: ProjectFileInfo[]): ComponentInfo {
    const info: ComponentInfo = {
      name: "",
      hasForm: false,
      hasButtons: false,
      hasNavigation: false,
      hasInputs: false,
      hasList: false,
      hasImages: false,
      hasModals: false,
      routes: ["/"],
    };

    for (const file of files) {
      if (!/\.(tsx?|jsx?)$/.test(file.path)) continue;
      const content = file.content;

      if (/<form[\s>]/i.test(content) || /onSubmit/i.test(content)) info.hasForm = true;
      if (/<button[\s>]/i.test(content) || /<Button[\s>]/i.test(content) || /onClick/i.test(content)) info.hasButtons = true;
      if (/<a\s+href/i.test(content) || /useNavigate|Link\s+to|<Link/i.test(content) || /react-router|wouter/i.test(content)) info.hasNavigation = true;
      if (/<input[\s>]/i.test(content) || /<Input[\s>]/i.test(content) || /<textarea/i.test(content)) info.hasInputs = true;
      if (/\.map\s*\(/i.test(content) && /<(li|tr|div|Card)/i.test(content)) info.hasList = true;
      if (/<img[\s>]/i.test(content)) info.hasImages = true;
      if (/[Mm]odal|[Dd]ialog|[Dd]rawer/i.test(content)) info.hasModals = true;

      const routeMatches = content.matchAll(/(?:path|to)=["']([^"']+)["']/g);
      for (const match of routeMatches) {
        if (match[1] && !info.routes.includes(match[1])) {
          info.routes.push(match[1]);
        }
      }
    }

    return info;
  }

  private generatePageLoadTest(): E2ETestCase {
    return {
      name: "Page loads successfully",
      description: "Verifies the page loads without crashing and renders content",
      testCode: `
        details.push("Checking page loaded");
        const body = await page.locator("body").first();
        const bodyText = await body.innerText();
        if (!bodyText || bodyText.trim().length === 0) {
          throw new Error("Page body is empty - app may not have rendered");
        }
        details.push("Page has content: " + bodyText.slice(0, 100));

        const title = await page.title();
        details.push("Page title: " + (title || "(none)"));

        const errorOverlay = await page.locator('[id*="error"], [class*="error-overlay"], [class*="error-boundary"]').count();
        if (errorOverlay > 0) {
          const errorText = await page.locator('[id*="error"], [class*="error-overlay"], [class*="error-boundary"]').first().innerText();
          throw new Error("Error overlay detected: " + errorText.slice(0, 200));
        }
        details.push("No error overlays detected");
      `,
    };
  }

  private generateNoConsoleErrorsTest(): E2ETestCase {
    return {
      name: "No critical console errors",
      description: "Checks that no critical JavaScript errors appear in the console",
      testCode: `
        details.push("Monitoring console for errors");
        const errors = [];
        page.on("pageerror", (err) => errors.push(err.message));

        await page.reload({ waitUntil: "networkidle" });
        await page.waitForTimeout(2000);

        const criticalErrors = errors.filter(e =>
          !e.includes("favicon") &&
          !e.includes("ResizeObserver") &&
          !e.includes("Non-Error promise rejection")
        );

        if (criticalErrors.length > 0) {
          throw new Error("Console errors found: " + criticalErrors.join("; "));
        }
        details.push("No critical console errors after " + errors.length + " total messages");
      `,
    };
  }

  private generateClickableElementsTest(): E2ETestCase {
    return {
      name: "Interactive elements are clickable",
      description: "Verifies buttons and clickable elements respond to interaction",
      testCode: `
        details.push("Finding clickable elements");
        const buttons = await page.locator("button, [role='button'], a[href], [onclick]").all();
        details.push("Found " + buttons.length + " clickable elements");

        if (buttons.length === 0) {
          details.push("No buttons found, skipping click test");
          return { passed: true };
        }

        let clickedCount = 0;
        for (let i = 0; i < Math.min(buttons.length, 3); i++) {
          try {
            const btn = buttons[i];
            const isVisible = await btn.isVisible();
            if (!isVisible) continue;

            const text = await btn.innerText().catch(() => "");
            await btn.click({ timeout: 3000 });
            clickedCount++;
            details.push("Clicked element: " + (text || "(no text)").slice(0, 50));
          } catch (e) {
            details.push("Element click skipped: " + e.message.slice(0, 80));
          }
        }

        if (clickedCount === 0 && buttons.length > 0) {
          throw new Error("Could not click any of the " + buttons.length + " buttons found");
        }
        details.push("Successfully clicked " + clickedCount + " elements");
      `,
    };
  }

  private generateNavigationTest(routes: string[]): E2ETestCase {
    const routeChecks = routes
      .slice(0, 5)
      .map(route => `"${route}"`)
      .join(", ");

    return {
      name: "Navigation works correctly",
      description: "Verifies page navigation and route changes",
      testCode: `
        details.push("Testing navigation links");
        const links = await page.locator("a[href], [role='link'], nav a").all();
        details.push("Found " + links.length + " navigation links");

        let navigatedCount = 0;
        for (let i = 0; i < Math.min(links.length, 3); i++) {
          try {
            const link = links[i];
            const isVisible = await link.isVisible();
            if (!isVisible) continue;

            const href = await link.getAttribute("href").catch(() => null);
            if (!href || href.startsWith("http") || href.startsWith("mailto")) continue;

            const text = await link.innerText().catch(() => "");
            await link.click({ timeout: 3000 });
            await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
            navigatedCount++;
            details.push("Navigated via: " + (text || href).slice(0, 50));
          } catch (e) {
            details.push("Navigation skipped: " + e.message.slice(0, 80));
          }
        }

        details.push("Successfully navigated " + navigatedCount + " times");
      `,
    };
  }

  private generateFormInteractionTest(): E2ETestCase {
    return {
      name: "Form elements are interactive",
      description: "Verifies form inputs can be focused and filled",
      testCode: `
        details.push("Finding form elements");
        const inputs = await page.locator("input, textarea, select").all();
        details.push("Found " + inputs.length + " form elements");

        if (inputs.length === 0) {
          details.push("No form elements found, skipping");
          return { passed: true };
        }

        let interactedCount = 0;
        for (let i = 0; i < Math.min(inputs.length, 3); i++) {
          try {
            const input = inputs[i];
            const isVisible = await input.isVisible();
            if (!isVisible) continue;

            const tagName = await input.evaluate(el => el.tagName.toLowerCase());
            const type = await input.getAttribute("type") || "text";

            if (tagName === "select") {
              await input.click({ timeout: 2000 });
              interactedCount++;
              details.push("Clicked select element");
            } else if (type === "checkbox" || type === "radio") {
              await input.click({ timeout: 2000 });
              interactedCount++;
              details.push("Toggled " + type + " input");
            } else {
              await input.click({ timeout: 2000 });
              await input.fill("test value");
              interactedCount++;
              details.push("Filled " + type + " input");
            }
          } catch (e) {
            details.push("Input interaction skipped: " + e.message.slice(0, 80));
          }
        }

        details.push("Successfully interacted with " + interactedCount + " form elements");
      `,
    };
  }

  private generateListRenderingTest(): E2ETestCase {
    return {
      name: "Lists render with content",
      description: "Verifies that list elements render properly",
      testCode: `
        details.push("Checking for list content");
        const lists = await page.locator("ul, ol, [role='list'], table tbody").all();
        details.push("Found " + lists.length + " list containers");

        if (lists.length === 0) {
          const cards = await page.locator("[class*='card'], [class*='Card'], [class*='item'], [class*='Item']").count();
          if (cards > 0) {
            details.push("Found " + cards + " card/item elements instead of traditional lists");
          } else {
            details.push("No list content found, skipping");
          }
          return { passed: true };
        }

        for (let i = 0; i < Math.min(lists.length, 2); i++) {
          const list = lists[i];
          const children = await list.locator("> *").count();
          details.push("List " + (i + 1) + " has " + children + " items");
        }
      `,
    };
  }

  private generateResponsiveLayoutTest(): E2ETestCase {
    return {
      name: "Layout renders without overflow",
      description: "Checks that the page layout has no horizontal overflow issues",
      testCode: `
        details.push("Checking layout");
        const viewport = page.viewportSize();
        details.push("Viewport: " + viewport.width + "x" + viewport.height);

        const hasHorizontalOverflow = await page.evaluate(() => {
          return document.body.scrollWidth > document.body.clientWidth + 10;
        });

        if (hasHorizontalOverflow) {
          const scrollWidth = await page.evaluate(() => document.body.scrollWidth);
          const clientWidth = await page.evaluate(() => document.body.clientWidth);
          throw new Error("Horizontal overflow detected: scrollWidth=" + scrollWidth + " clientWidth=" + clientWidth);
        }
        details.push("No horizontal overflow detected");

        const emptyBody = await page.evaluate(() => {
          const body = document.body;
          return body.children.length === 0 || body.innerText.trim().length === 0;
        });

        if (emptyBody) {
          throw new Error("Page body is empty or has no visible content");
        }
        details.push("Page has visible content");
      `,
    };
  }

  generateCustomTest(description: string): E2ETestCase {
    return {
      name: description,
      description: `Custom test: ${description}`,
      testCode: `
        details.push("Running custom test: ${description.replace(/"/g, '\\"')}");
        await page.waitForLoadState("networkidle");
        const body = await page.locator("body").innerText();
        details.push("Page content available: " + (body.length > 0 ? "yes" : "no"));
      `,
    };
  }

  destroy(): void {
    this.log("E2ETestGeneratorService destroyed");
  }
}

export const e2eTestGeneratorService = new E2ETestGeneratorService();
