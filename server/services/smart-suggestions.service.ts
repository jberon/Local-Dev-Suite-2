import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

export interface SmartSuggestion {
  id: string;
  type: "enhancement" | "quality" | "security" | "ux" | "performance";
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  prompt: string;
  detectedPattern: string;
}

class SmartSuggestionsService extends BaseService {
  private static instance: SmartSuggestionsService;
  private cache: ManagedMap<string, SmartSuggestion[]>;

  private constructor() {
    super("SmartSuggestionsService");
    this.cache = this.createManagedMap<string, SmartSuggestion[]>({ maxSize: 200, strategy: "lru" });
  }

  static getInstance(): SmartSuggestionsService {
    if (!SmartSuggestionsService.instance) {
      SmartSuggestionsService.instance = new SmartSuggestionsService();
    }
    return SmartSuggestionsService.instance;
  }

  analyze(generatedCode: string, userPrompt: string): SmartSuggestion[] {
    if (!generatedCode || generatedCode.length < 50) return [];

    const cacheKey = `${generatedCode.length}:${generatedCode.slice(0, 200)}:${userPrompt.slice(0, 50)}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const suggestions: SmartSuggestion[] = [];
    let idCounter = 1;

    const makeId = () => `suggestion_${Date.now()}_${idCounter++}`;

    if (this.hasForms(generatedCode) && !this.hasFormValidation(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "quality",
        title: "Add Form Validation",
        description: "Your forms don't have input validation. Adding validation prevents invalid data and improves user experience.",
        priority: "high",
        prompt: "Add form validation to all form inputs with helpful error messages",
        detectedPattern: "forms_without_validation"
      });
    }

    if (this.hasDataFetching(generatedCode) && !this.hasLoadingStates(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "ux",
        title: "Add Loading States",
        description: "Your app fetches data but doesn't show loading indicators. Users won't know if something is loading.",
        priority: "high",
        prompt: "Add loading spinners and skeleton states for all data fetching operations",
        detectedPattern: "fetching_without_loading"
      });
    }

    if (this.hasAsyncOperations(generatedCode) && !this.hasErrorHandling(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "quality",
        title: "Add Error Handling",
        description: "Async operations should handle errors gracefully with user-friendly messages.",
        priority: "high",
        prompt: "Add try-catch error handling with user-friendly error messages for all async operations",
        detectedPattern: "missing_error_handling"
      });
    }

    if (!this.hasResponsiveDesign(generatedCode) && generatedCode.length > 500) {
      suggestions.push({
        id: makeId(),
        type: "ux",
        title: "Add Responsive Design",
        description: "Your layout doesn't use responsive breakpoints. It may not look good on mobile devices.",
        priority: "medium",
        prompt: "Make the layout responsive for mobile, tablet, and desktop screens",
        detectedPattern: "not_responsive"
      });
    }

    if (!this.hasDarkMode(generatedCode) && generatedCode.length > 300) {
      suggestions.push({
        id: makeId(),
        type: "ux",
        title: "Add Dark Mode",
        description: "Adding a dark mode option improves accessibility and user comfort.",
        priority: "low",
        prompt: "Add dark mode support with a toggle button",
        detectedPattern: "no_dark_mode"
      });
    }

    if (this.hasInteractiveElements(generatedCode) && !this.hasAccessibility(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "quality",
        title: "Improve Accessibility",
        description: "Adding ARIA labels and keyboard navigation makes your app usable by everyone.",
        priority: "medium",
        prompt: "Add ARIA labels, keyboard navigation, and proper semantic HTML for accessibility",
        detectedPattern: "missing_accessibility"
      });
    }

    if (this.hasLists(generatedCode) && !this.hasEmptyStates(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "ux",
        title: "Add Empty States",
        description: "Lists and collections should show a helpful message when there's no data.",
        priority: "medium",
        prompt: "Add empty state messages with helpful actions for all lists and data displays",
        detectedPattern: "missing_empty_states"
      });
    }

    if (this.hasHardcodedStrings(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "quality",
        title: "Extract Constants",
        description: "Some strings and values are hardcoded. Extracting them improves maintainability.",
        priority: "low",
        prompt: "Extract hardcoded strings, URLs, and magic numbers into constants",
        detectedPattern: "hardcoded_values"
      });
    }

    if (this.hasLargeListRendering(generatedCode) && !this.hasSearchFilter(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "enhancement",
        title: "Add Search & Filter",
        description: "Large lists benefit from search and filter functionality for easier navigation.",
        priority: "medium",
        prompt: "Add search and filter capabilities to the list views",
        detectedPattern: "list_without_search"
      });
    }

    if (generatedCode.length > 1000 && !this.hasAnimations(generatedCode)) {
      suggestions.push({
        id: makeId(),
        type: "ux",
        title: "Add Subtle Animations",
        description: "Smooth transitions and micro-animations make the app feel more polished.",
        priority: "low",
        prompt: "Add subtle animations and transitions for page changes, hover effects, and element entry",
        detectedPattern: "no_animations"
      });
    }

    const priorityOrder = { high: 0, medium: 1, low: 2 };
    suggestions.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

    const result = suggestions.slice(0, 5);
    this.cache.set(cacheKey, result);
    return result;
  }

  private hasForms(code: string): boolean {
    return code.includes("<form") || code.includes("<input") || code.includes("<textarea") ||
           code.includes("onSubmit") || code.includes("handleSubmit");
  }

  private hasFormValidation(code: string): boolean {
    return code.includes("required") || code.includes("pattern=") || code.includes("validate") ||
           code.includes("Zod") || code.includes("yup") || code.includes("zodResolver") ||
           code.includes("formState.errors") || code.includes("validation");
  }

  private hasDataFetching(code: string): boolean {
    return code.includes("fetch(") || code.includes("axios") || code.includes("useQuery") ||
           code.includes("useSWR") || code.includes("XMLHttpRequest");
  }

  private hasLoadingStates(code: string): boolean {
    return code.includes("isLoading") || code.includes("loading") || code.includes("Skeleton") ||
           code.includes("Spinner") || code.includes("Loading") || code.includes("isPending");
  }

  private hasAsyncOperations(code: string): boolean {
    return code.includes("async ") || code.includes("await ") || code.includes(".then(") ||
           code.includes("Promise") || code.includes("fetch(");
  }

  private hasErrorHandling(code: string): boolean {
    return code.includes("try {") || code.includes("catch") || code.includes(".catch(") ||
           code.includes("onError") || code.includes("isError") || code.includes("error &&");
  }

  private hasResponsiveDesign(code: string): boolean {
    return /\b(sm:|md:|lg:|xl:|2xl:)/.test(code) || code.includes("@media") ||
           code.includes("useMediaQuery") || code.includes("responsive");
  }

  private hasDarkMode(code: string): boolean {
    return code.includes("dark:") || code.includes("darkMode") || code.includes("ThemeProvider") ||
           code.includes("useTheme") || code.includes("color-scheme");
  }

  private hasInteractiveElements(code: string): boolean {
    return code.includes("<button") || code.includes("<Button") || code.includes("<a ") ||
           code.includes("onClick") || code.includes("<input");
  }

  private hasAccessibility(code: string): boolean {
    return code.includes("aria-") || code.includes("role=") || code.includes("tabIndex") ||
           code.includes("sr-only") || code.includes("alt=");
  }

  private hasLists(code: string): boolean {
    return code.includes(".map(") || code.includes("<ul") || code.includes("<ol") ||
           code.includes("<li") || code.includes("forEach");
  }

  private hasEmptyStates(code: string): boolean {
    return code.includes("length === 0") || code.includes("length > 0") ||
           code.includes("isEmpty") || code.includes("no data") || code.includes("No items") ||
           code.includes("empty") || code.includes(".length ?") || code.includes("!data");
  }

  private hasHardcodedStrings(code: string): boolean {
    const urlMatches = code.match(/https?:\/\/[^\s"'`]+/g) || [];
    const hardcodedUrls = urlMatches.filter(u => !u.includes("localhost") && !u.includes("example.com"));
    return hardcodedUrls.length > 2;
  }

  private hasLargeListRendering(code: string): boolean {
    const mapCalls = (code.match(/\.map\(/g) || []).length;
    return mapCalls >= 2;
  }

  private hasSearchFilter(code: string): boolean {
    return code.includes("search") || code.includes("filter") || code.includes("Search") ||
           code.includes("Filter") || code.includes("query");
  }

  private hasAnimations(code: string): boolean {
    return code.includes("transition") || code.includes("animate") || code.includes("framer-motion") ||
           code.includes("motion.") || code.includes("@keyframes") || code.includes("Transition");
  }

  destroy(): void {
    this.cache.clear();
    this.log("SmartSuggestionsService shut down");
  }
}

export const smartSuggestionsService = lazyService(() => SmartSuggestionsService.getInstance());
