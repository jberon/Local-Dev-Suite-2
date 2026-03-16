import type { Issue } from "./types";

export function runUIQualityPass(code: string): { code: string; issues: Issue[] } {
  const issues: Issue[] = [];

  checkArbitrarySpacing(code, issues);
  checkResponsiveDesign(code, issues);
  checkEmptyStates(code, issues);
  checkLoadingStates(code, issues);
  checkAccessibilityBasics(code, issues);
  checkColorConsistency(code, issues);
  checkInteractiveFeedback(code, issues);

  return { code, issues };
}

function checkArbitrarySpacing(code: string, issues: Issue[]) {
  const arbitraryPattern = /(?:p|m|gap|space-[xy]|px|py|mx|my|mt|mb|ml|mr|pt|pb|pl|pr)-\[\d+px\]/g;
  const matches = code.match(arbitraryPattern);
  if (matches && matches.length > 2) {
    issues.push({
      type: "ui-arbitrary-spacing",
      severity: "warning",
      message: `Found ${matches.length} arbitrary spacing values (${matches.slice(0, 3).join(", ")}). Prefer Tailwind scale values (p-4, p-6, gap-4) for consistency.`,
      fixed: false,
    });
  }
}

function checkResponsiveDesign(code: string, issues: Issue[]) {
  const hasGrid = /\bgrid\b/.test(code) && /\bgrid-cols-\d/.test(code);
  const hasFlex = /\bflex\b/.test(code);
  const hasResponsive = /\b(sm|md|lg|xl):/m.test(code);

  if ((hasGrid || hasFlex) && !hasResponsive) {
    issues.push({
      type: "ui-no-responsive",
      severity: "warning",
      message: "Layout uses grid/flex but has no responsive breakpoints (sm:, md:, lg:). Add responsive classes for mobile support.",
      fixed: false,
    });
  }
}

function checkEmptyStates(code: string, issues: Issue[]) {
  const hasList = /\.map\s*\(/.test(code);
  const hasTable = /<table/i.test(code) || /\btbody\b/i.test(code);
  const hasEmptyCheck =
    /\.length\s*===?\s*0/.test(code) ||
    /\.length\s*<\s*1/.test(code) ||
    /!\s*\w+\.length/.test(code) ||
    /\bempty\b/i.test(code) ||
    /\bno\s+(items?|results?|data|records?|entries|tasks?|posts?|messages?|products?)\b/i.test(code);

  if ((hasList || hasTable) && !hasEmptyCheck) {
    issues.push({
      type: "ui-no-empty-state",
      severity: "warning",
      message: "Component renders a list/table but has no empty state. Add a message when there are no items to display.",
      fixed: false,
    });
  }
}

function checkLoadingStates(code: string, issues: Issue[]) {
  const hasFetch =
    /\bfetch\s*\(/.test(code) ||
    /\buseEffect\b/.test(code) && /\b(setData|setItems|setResults|setLoading)\b/.test(code) ||
    /\buseQuery\b/.test(code) ||
    /\baxios\b/.test(code);

  const hasLoadingState =
    /\b(loading|isLoading|isPending|skeleton|Skeleton|Spinner|spinner|Loading)\b/.test(code) ||
    /animate-pulse/.test(code) ||
    /\bLoader\b/.test(code);

  if (hasFetch && !hasLoadingState) {
    issues.push({
      type: "ui-no-loading-state",
      severity: "warning",
      message: "Component fetches data but has no loading state. Add a skeleton or spinner while data is loading.",
      fixed: false,
    });
  }
}

function checkAccessibilityBasics(code: string, issues: Issue[]) {
  const imgWithoutAlt = /<img\b(?![^>]*\balt\s*=)[^>]*>/gi;
  const imgMatches = code.match(imgWithoutAlt);
  if (imgMatches && imgMatches.length > 0) {
    issues.push({
      type: "ui-img-no-alt",
      severity: "warning",
      message: `Found ${imgMatches.length} <img> tag(s) without alt text. Add descriptive alt attributes for accessibility.`,
      fixed: false,
    });
  }

  const buttonWithoutContent = /<button\b[^>]*>\s*<(?:svg|img|icon)/gi;
  const iconButtonMatches = code.match(buttonWithoutContent);
  if (iconButtonMatches) {
    const hasAriaLabel = /<button\b[^>]*aria-label/gi;
    const ariaMatches = code.match(hasAriaLabel);
    const ariaCount = ariaMatches?.length ?? 0;
    if (ariaCount < iconButtonMatches.length) {
      issues.push({
        type: "ui-button-no-label",
        severity: "warning",
        message: "Icon-only button(s) found without aria-label. Add aria-label for screen reader accessibility.",
        fixed: false,
      });
    }
  }

  const inputWithoutLabel = /<input\b/gi;
  const inputMatches = code.match(inputWithoutLabel);
  const labelMatches = code.match(/<label\b/gi);
  const ariaLabelInputs = code.match(/<input\b[^>]*(?:aria-label|placeholder)/gi);
  if (inputMatches && inputMatches.length > 0) {
    const labelCount = (labelMatches?.length ?? 0) + (ariaLabelInputs?.length ?? 0);
    if (labelCount < inputMatches.length) {
      issues.push({
        type: "ui-input-no-label",
        severity: "info",
        message: "Some <input> elements may lack associated <label> or aria-label attributes.",
        fixed: false,
      });
    }
  }
}

function checkColorConsistency(code: string, issues: Issue[]) {
  const hardcodedColors = /(?:bg|text|border|fill|stroke)-\[#[0-9a-fA-F]{3,8}\]/g;
  const matches = code.match(hardcodedColors);
  if (matches && matches.length > 2) {
    issues.push({
      type: "ui-hardcoded-colors",
      severity: "warning",
      message: `Found ${matches.length} hardcoded color values (${matches.slice(0, 3).join(", ")}). Use Tailwind semantic colors (bg-primary, text-muted-foreground) for consistency.`,
      fixed: false,
    });
  }

  const inlineColors = /style=\{?\{[^}]*(?:color|background|backgroundColor)\s*:\s*['"]#[0-9a-fA-F]/gi;
  const inlineMatches = code.match(inlineColors);
  if (inlineMatches && inlineMatches.length > 0) {
    issues.push({
      type: "ui-inline-colors",
      severity: "warning",
      message: `Found ${inlineMatches.length} inline style color(s). Use Tailwind classes instead of inline color styles.`,
      fixed: false,
    });
  }
}

function checkInteractiveFeedback(code: string, issues: Issue[]) {
  const hasClickableCards =
    /onClick/.test(code) && /\brounded/.test(code) && /\bborder\b/.test(code);
  const hasHoverFeedback = /hover:/.test(code);

  if (hasClickableCards && !hasHoverFeedback) {
    issues.push({
      type: "ui-no-hover-feedback",
      severity: "info",
      message: "Clickable elements found without hover styles. Add hover: states for visual feedback (e.g., hover:shadow-md, hover:bg-accent).",
      fixed: false,
    });
  }

  const hasButtons = /<button\b/gi.test(code);
  const hasFocusVisible = /focus-visible:/.test(code) || /focus:ring/.test(code) || /focus:outline/.test(code);

  if (hasButtons && !hasFocusVisible) {
    issues.push({
      type: "ui-no-focus-styles",
      severity: "info",
      message: "Buttons found without focus-visible styles. Add focus-visible:ring-2 for keyboard navigation accessibility.",
      fixed: false,
    });
  }
}
