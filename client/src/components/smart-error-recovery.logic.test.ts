import { describe, it, expect } from "vitest";
import { classifyError } from "../lib/error-classifier";

describe("classifyError", () => {
  describe("Connection Error classification", () => {
    it("classifies ECONNREFUSED as Connection Error", () => {
      const result = classifyError("ECONNREFUSED: connect failed");
      expect(result.type).toBe("Connection Error");
      expect(result.icon).toBe("wifi-off");
      expect(result.suggestions).toHaveLength(3);
    });

    it("classifies network errors", () => {
      const result = classifyError("Network request failed");
      expect(result.type).toBe("Connection Error");
      expect(result.icon).toBe("wifi-off");
    });

    it("classifies fetch errors", () => {
      const result = classifyError("Failed to fetch from server");
      expect(result.type).toBe("Connection Error");
      expect(result.icon).toBe("wifi-off");
    });

    it("classifies connection errors", () => {
      const result = classifyError("Connection refused by host");
      expect(result.type).toBe("Connection Error");
      expect(result.icon).toBe("wifi-off");
    });

    it("is case-insensitive", () => {
      const result = classifyError("NETWORK ERROR occurred");
      expect(result.type).toBe("Connection Error");
    });

    it("provides LM Studio, endpoint, and restart suggestions", () => {
      const result = classifyError("econnrefused");
      expect(result.suggestions[0].title).toBe("Check LM Studio");
      expect(result.suggestions[1].title).toBe("Verify endpoint");
      expect(result.suggestions[2].title).toBe("Restart server");
    });
  });

  describe("Timeout Error classification", () => {
    it("classifies timeout errors", () => {
      const result = classifyError("Request timeout after 30s");
      expect(result.type).toBe("Timeout Error");
      expect(result.icon).toBe("refresh");
      expect(result.suggestions).toHaveLength(3);
    });

    it("classifies 'timed out' errors", () => {
      const result = classifyError("The operation timed out");
      expect(result.type).toBe("Timeout Error");
    });

    it("classifies deadline errors", () => {
      const result = classifyError("Deadline exceeded for generation");
      expect(result.type).toBe("Timeout Error");
    });

    it("provides simplify, smaller model, and resources suggestions", () => {
      const result = classifyError("timeout");
      expect(result.suggestions[0].title).toBe("Simplify your prompt");
      expect(result.suggestions[1].title).toBe("Use a smaller model");
      expect(result.suggestions[2].title).toBe("Check system resources");
    });
  });

  describe("Validation Error classification", () => {
    it("classifies syntax errors", () => {
      const result = classifyError("Syntax error in generated code");
      expect(result.type).toBe("Validation Error");
      expect(result.icon).toBe("bug");
      expect(result.suggestions).toHaveLength(3);
    });

    it("classifies parse errors", () => {
      const result = classifyError("Failed to parse JSON response");
      expect(result.type).toBe("Validation Error");
    });

    it("classifies invalid errors", () => {
      const result = classifyError("Invalid input provided");
      expect(result.type).toBe("Validation Error");
    });

    it("classifies validation errors", () => {
      const result = classifyError("Validation failed for field");
      expect(result.type).toBe("Validation Error");
    });

    it("provides rephrase, retry, and break down suggestions", () => {
      const result = classifyError("syntax error");
      expect(result.suggestions[0].title).toBe("Rephrase your prompt");
      expect(result.suggestions[1].title).toBe("Try again");
      expect(result.suggestions[2].title).toBe("Break it down");
    });
  });

  describe("Default Error classification", () => {
    it("classifies unknown errors as generic Error", () => {
      const result = classifyError("Something went wrong");
      expect(result.type).toBe("Error");
      expect(result.icon).toBe("alert");
      expect(result.suggestions).toHaveLength(3);
    });

    it("classifies empty-ish errors as generic Error", () => {
      const result = classifyError("unexpected failure");
      expect(result.type).toBe("Error");
    });

    it("provides try again, simplify, and check settings suggestions", () => {
      const result = classifyError("unknown problem");
      expect(result.suggestions[0].title).toBe("Try again");
      expect(result.suggestions[1].title).toBe("Simplify");
      expect(result.suggestions[2].title).toBe("Check settings");
    });
  });

  describe("Priority ordering", () => {
    it("connection keywords take priority over others", () => {
      const result = classifyError("connection timeout");
      expect(result.type).toBe("Connection Error");
    });

    it("timeout takes priority over validation", () => {
      const result = classifyError("timeout during validation");
      expect(result.type).toBe("Timeout Error");
    });
  });

  describe("Suggestion structure", () => {
    it("every suggestion has title and description strings", () => {
      const categories = [
        "econnrefused",
        "timeout",
        "syntax error",
        "unknown error",
      ];
      for (const err of categories) {
        const result = classifyError(err);
        for (const s of result.suggestions) {
          expect(typeof s.title).toBe("string");
          expect(typeof s.description).toBe("string");
          expect(s.title.length).toBeGreaterThan(0);
          expect(s.description.length).toBeGreaterThan(0);
        }
      }
    });
  });
});
