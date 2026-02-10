import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("openai", () => {
  const mockGenerate = vi.fn();
  const mockEdit = vi.fn();
  function MockOpenAI() {
    return {
      images: { generate: mockGenerate, edit: mockEdit },
    };
  }
  (MockOpenAI as any).__mockGenerate = mockGenerate;
  (MockOpenAI as any).__mockEdit = mockEdit;
  return {
    default: MockOpenAI,
    toFile: vi.fn(async (stream: any, name: string, opts: any) => ({ name, stream, opts })),
  };
});

vi.mock("node:fs", () => ({
  default: {
    createReadStream: vi.fn((path: string) => `stream:${path}`),
    writeFileSync: vi.fn(),
  },
  createReadStream: vi.fn((path: string) => `stream:${path}`),
  writeFileSync: vi.fn(),
}));

import OpenAI from "openai";

const mockGenerate = (OpenAI as any).__mockGenerate as ReturnType<typeof vi.fn>;
const mockEdit = (OpenAI as any).__mockEdit as ReturnType<typeof vi.fn>;

import { generateImageBuffer, editImages } from "../client";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("generateImageBuffer", () => {
  it("returns a buffer from generated image", async () => {
    const fakeBase64 = Buffer.from("test-image").toString("base64");
    mockGenerate.mockResolvedValue({
      data: [{ b64_json: fakeBase64 }],
    });

    const result = await generateImageBuffer("A sunset");
    expect(result).toBeInstanceOf(Buffer);
    expect(result.toString()).toBe("test-image");
    expect(mockGenerate).toHaveBeenCalledWith({
      model: "gpt-image-1",
      prompt: "A sunset",
      size: "1024x1024",
    });
  });

  it("accepts custom size parameter", async () => {
    mockGenerate.mockResolvedValue({ data: [{ b64_json: "" }] });
    await generateImageBuffer("A cat", "512x512");
    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ size: "512x512" })
    );
  });

  it("returns empty buffer when no b64_json", async () => {
    mockGenerate.mockResolvedValue({ data: [{}] });
    const result = await generateImageBuffer("test");
    expect(result).toBeInstanceOf(Buffer);
    expect(result.length).toBe(0);
  });
});

describe("editImages", () => {
  it("calls images.edit with provided files and prompt", async () => {
    const fakeBase64 = Buffer.from("edited-image").toString("base64");
    mockEdit.mockResolvedValue({
      data: [{ b64_json: fakeBase64 }],
    });

    const result = await editImages(["img1.png", "img2.png"], "Merge these");
    expect(result).toBeInstanceOf(Buffer);
    expect(result.toString()).toBe("edited-image");
    expect(mockEdit).toHaveBeenCalledWith(expect.objectContaining({
      model: "gpt-image-1",
      prompt: "Merge these",
    }));
  });

  it("writes to outputPath when provided", async () => {
    const fakeBase64 = Buffer.from("out").toString("base64");
    mockEdit.mockResolvedValue({ data: [{ b64_json: fakeBase64 }] });

    const fs = await import("node:fs");
    await editImages(["img.png"], "Edit", "/tmp/out.png");
    expect(fs.default.writeFileSync).toHaveBeenCalledWith("/tmp/out.png", expect.any(Buffer));
  });

  it("does not write when no outputPath", async () => {
    mockEdit.mockResolvedValue({ data: [{ b64_json: "" }] });

    const fs = await import("node:fs");
    await editImages(["img.png"], "Edit");
    expect(fs.default.writeFileSync).not.toHaveBeenCalled();
  });
});
