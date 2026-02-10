import { useState, useCallback, useRef } from "react";
import type { TestStep } from "./types";

export function useTestAnalysis(code: string, projectName?: string) {
  const [isGeneratingSteps, setIsGeneratingSteps] = useState(false);
  const [testTitle, setTestTitle] = useState("Visual Test Runner");
  const [analysisThought, setAnalysisThought] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const setMounted = useCallback((mounted: boolean) => {
    isMountedRef.current = mounted;
  }, []);

  const abortAnalysis = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  const analyzeCodeForTests = useCallback(async (): Promise<TestStep[]> => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;
    
    if (!isMountedRef.current) return [];
    setIsGeneratingSteps(true);
    setAnalysisThought("Analyzing code structure...");
    
    await new Promise(resolve => setTimeout(resolve, 500));
    if (signal.aborted || !isMountedRef.current) return [];
    
    const steps: TestStep[] = [];
    
    const hasButton = code.includes("button") || code.includes("Button") || code.includes("onClick");
    const hasInput = code.includes("input") || code.includes("Input") || code.includes("onChange");
    const hasForm = code.includes("form") || code.includes("Form") || code.includes("onSubmit");
    const hasList = code.includes("map(") && (code.includes("<li") || code.includes("<div"));
    const hasNav = code.includes("nav") || code.includes("Nav") || code.includes("sidebar");
    const hasCard = code.includes("Card") || code.includes("card");
    const hasTable = code.includes("table") || code.includes("Table") || code.includes("<tr");
    const hasChart = code.includes("Chart") || code.includes("chart") || code.includes("graph");
    
    if (!isMountedRef.current) return [];
    setAnalysisThought("Identifying testable components...");
    await new Promise(resolve => setTimeout(resolve, 400));
    if (signal.aborted || !isMountedRef.current) return [];

    steps.push({
      id: "1",
      action: "analyze",
      description: "Analyze application structure",
      thought: "I'll start by examining the component hierarchy and identifying key interaction points.",
      x: 300,
      y: 50,
      status: "pending",
    });

    steps.push({
      id: "2",
      action: "navigate",
      description: "Load and render application",
      thought: "Now I'm loading the application to verify it renders without errors.",
      x: 300,
      y: 100,
      status: "pending",
    });

    steps.push({
      id: "3",
      action: "verify",
      description: "Verify initial render is successful",
      thought: "Checking that all expected elements are visible on the page.",
      x: 300,
      y: 120,
      status: "pending",
    });

    if (hasNav) {
      if (!isMountedRef.current || signal.aborted) return steps;
      setAnalysisThought("Found navigation elements...");
      await new Promise(resolve => setTimeout(resolve, 200));
      if (!isMountedRef.current || signal.aborted) return steps;
      
      steps.push({
        id: "nav-1",
        action: "verify",
        description: "Verify navigation is accessible",
        thought: "I found navigation elements - checking they're properly structured for accessibility.",
        x: 100,
        y: 150,
        status: "pending",
      });
    }

    if (hasInput) {
      if (!isMountedRef.current || signal.aborted) return steps;
      setAnalysisThought("Analyzing input fields...");
      await new Promise(resolve => setTimeout(resolve, 200));
      if (!isMountedRef.current || signal.aborted) return steps;
      
      steps.push({
        id: "input-1",
        action: "click",
        target: "input",
        description: "Focus on input field",
        thought: "I'm testing the input field by clicking to focus it.",
        x: 250,
        y: 180,
        status: "pending",
      });
      
      steps.push({
        id: "input-2",
        action: "type",
        value: "Test value",
        description: "Type test content",
        thought: "Now entering test data to verify the input accepts and displays text correctly.",
        x: 250,
        y: 180,
        status: "pending",
      });

      steps.push({
        id: "input-3",
        action: "verify",
        description: "Verify input value updates",
        thought: "Checking that the input field properly reflects the typed content.",
        x: 250,
        y: 180,
        status: "pending",
      });
    }

    if (hasButton) {
      if (!isMountedRef.current || signal.aborted) return steps;
      setAnalysisThought("Testing interactive buttons...");
      await new Promise(resolve => setTimeout(resolve, 200));
      if (!isMountedRef.current || signal.aborted) return steps;
      
      steps.push({
        id: "btn-1",
        action: "verify",
        description: "Verify button is visible and enabled",
        thought: "Locating the primary action button to test its functionality.",
        x: 320,
        y: 250,
        status: "pending",
      });
      
      steps.push({
        id: "btn-2",
        action: "click",
        target: "button",
        description: "Click primary action button",
        thought: "Clicking the button to trigger its action handler.",
        x: 320,
        y: 250,
        status: "pending",
      });
      
      steps.push({
        id: "btn-3",
        action: "verify",
        description: "Verify button action completed",
        thought: "Confirming the button click produced the expected result.",
        x: 320,
        y: 280,
        status: "pending",
      });
    }

    if (hasForm) {
      if (!isMountedRef.current || signal.aborted) return steps;
      setAnalysisThought("Testing form submission...");
      await new Promise(resolve => setTimeout(resolve, 200));
      if (!isMountedRef.current || signal.aborted) return steps;
      
      steps.push({
        id: "form-1",
        action: "verify",
        description: "Verify form structure is valid",
        thought: "Checking that the form has all required fields and proper structure.",
        x: 300,
        y: 320,
        status: "pending",
      });

      steps.push({
        id: "form-2",
        action: "click",
        target: "submit",
        description: "Submit form",
        thought: "Testing form submission with the current field values.",
        x: 350,
        y: 350,
        status: "pending",
      });
    }

    if (hasList) {
      if (!isMountedRef.current || signal.aborted) return steps;
      setAnalysisThought("Verifying list rendering...");
      await new Promise(resolve => setTimeout(resolve, 200));
      if (!isMountedRef.current || signal.aborted) return steps;
      
      steps.push({
        id: "list-1",
        action: "verify",
        description: "Verify list renders with items",
        thought: "Checking that the list component properly renders its data.",
        x: 280,
        y: 300,
        status: "pending",
      });
    }

    if (hasCard) {
      if (!isMountedRef.current || signal.aborted) return steps;
      setAnalysisThought("Checking card components...");
      await new Promise(resolve => setTimeout(resolve, 200));
      if (!isMountedRef.current || signal.aborted) return steps;
      
      steps.push({
        id: "card-1",
        action: "verify",
        description: "Verify card layout and content",
        thought: "Inspecting card components for proper content display and styling.",
        x: 300,
        y: 280,
        status: "pending",
      });
    }

    if (hasTable) {
      steps.push({
        id: "table-1",
        action: "verify",
        description: "Verify table displays data correctly",
        thought: "Checking that table rows and columns render properly with data.",
        x: 350,
        y: 300,
        status: "pending",
      });
    }

    if (hasChart) {
      steps.push({
        id: "chart-1",
        action: "verify",
        description: "Verify chart renders correctly",
        thought: "Confirming the chart visualization is displaying data as expected.",
        x: 400,
        y: 250,
        status: "pending",
      });
    }

    if (!isMountedRef.current || signal.aborted) return steps;
    setAnalysisThought("Preparing final verification...");
    await new Promise(resolve => setTimeout(resolve, 300));
    if (!isMountedRef.current || signal.aborted) return steps;

    steps.push({
      id: "final",
      action: "verify",
      description: "Final verification - app is functional",
      thought: "All tests complete. The application appears to be working correctly!",
      x: 300,
      y: 200,
      status: "pending",
    });

    if (!isMountedRef.current) return steps;
    setIsGeneratingSteps(false);
    setAnalysisThought("");
    
    const componentCount = [hasButton, hasInput, hasForm, hasList, hasNav, hasCard, hasTable, hasChart].filter(Boolean).length;
    setTestTitle(`Testing ${projectName || 'App'}: ${componentCount} component types detected`);

    return steps;
  }, [code, projectName]);

  return {
    analyzeCodeForTests,
    isGeneratingSteps,
    testTitle,
    analysisThought,
    setMounted,
    abortAnalysis,
    isMountedRef,
  };
}
