import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("openai", () => {
  const mockChatCreate = vi.fn();
  const mockTranscriptionsCreate = vi.fn();
  function MockOpenAI() {
    return {
      chat: { completions: { create: mockChatCreate } },
      audio: { transcriptions: { create: mockTranscriptionsCreate } },
    };
  }
  (MockOpenAI as any).__mockChatCreate = mockChatCreate;
  (MockOpenAI as any).__mockTranscriptionsCreate = mockTranscriptionsCreate;
  return {
    default: MockOpenAI,
    toFile: vi.fn(async (buf: Buffer, name: string) => ({ name, buffer: buf })),
  };
});

vi.mock("child_process", () => ({
  spawn: vi.fn(() => {
    const handlers: Record<string, Function> = {};
    return {
      stderr: { on: vi.fn() },
      on: vi.fn((event: string, cb: Function) => {
        handlers[event] = cb;
        if (event === "close") setTimeout(() => cb(0), 0);
      }),
    };
  }),
}));

vi.mock("fs/promises", () => ({
  writeFile: vi.fn(async () => {}),
  readFile: vi.fn(async () => Buffer.from("fake-wav")),
  unlink: vi.fn(async () => {}),
}));

import OpenAI from "openai";
import { detectAudioFormat, ensureCompatibleFormat, voiceChat, textToSpeech, speechToText } from "../client";

const mockChatCreate = (OpenAI as any).__mockChatCreate as ReturnType<typeof vi.fn>;
const mockTranscriptionsCreate = (OpenAI as any).__mockTranscriptionsCreate as ReturnType<typeof vi.fn>;

describe("detectAudioFormat", () => {
  it("returns unknown for buffers shorter than 12 bytes", () => {
    expect(detectAudioFormat(Buffer.alloc(5))).toBe("unknown");
  });

  it("detects WAV format", () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0x52; buf[1] = 0x49; buf[2] = 0x46; buf[3] = 0x46;
    expect(detectAudioFormat(buf)).toBe("wav");
  });

  it("detects WebM format", () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0x1a; buf[1] = 0x45; buf[2] = 0xdf; buf[3] = 0xa3;
    expect(detectAudioFormat(buf)).toBe("webm");
  });

  it("detects MP3 with frame sync", () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0xff; buf[1] = 0xfb;
    expect(detectAudioFormat(buf)).toBe("mp3");
  });

  it("detects MP3 with ID3 tag", () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0x49; buf[1] = 0x44; buf[2] = 0x33;
    expect(detectAudioFormat(buf)).toBe("mp3");
  });

  it("detects MP4 format", () => {
    const buf = Buffer.alloc(12);
    buf[4] = 0x66; buf[5] = 0x74; buf[6] = 0x79; buf[7] = 0x70;
    expect(detectAudioFormat(buf)).toBe("mp4");
  });

  it("detects OGG format", () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0x4f; buf[1] = 0x67; buf[2] = 0x67; buf[3] = 0x53;
    expect(detectAudioFormat(buf)).toBe("ogg");
  });

  it("returns unknown for unrecognized formats", () => {
    const buf = Buffer.alloc(12, 0x00);
    expect(detectAudioFormat(buf)).toBe("unknown");
  });
});

describe("ensureCompatibleFormat", () => {
  it("passes through WAV buffers", async () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0x52; buf[1] = 0x49; buf[2] = 0x46; buf[3] = 0x46;
    const result = await ensureCompatibleFormat(buf);
    expect(result.format).toBe("wav");
    expect(result.buffer).toBe(buf);
  });

  it("passes through MP3 buffers", async () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0xff; buf[1] = 0xfb;
    const result = await ensureCompatibleFormat(buf);
    expect(result.format).toBe("mp3");
    expect(result.buffer).toBe(buf);
  });

  it("converts WebM to WAV", async () => {
    const buf = Buffer.alloc(12);
    buf[0] = 0x1a; buf[1] = 0x45; buf[2] = 0xdf; buf[3] = 0xa3;
    const result = await ensureCompatibleFormat(buf);
    expect(result.format).toBe("wav");
  });
});

describe("voiceChat", () => {
  beforeEach(() => {
    mockChatCreate.mockReset();
  });

  it("calls OpenAI with correct parameters and returns transcript and audio", async () => {
    mockChatCreate.mockResolvedValue({
      choices: [{
        message: {
          audio: {
            transcript: "Hello world",
            data: Buffer.from("response-audio").toString("base64"),
          },
        },
      }],
    });

    const result = await voiceChat(Buffer.from("test-audio"), "alloy", "wav", "mp3");
    expect(result.transcript).toBe("Hello world");
    expect(result.audioResponse).toBeInstanceOf(Buffer);
    expect(mockChatCreate).toHaveBeenCalledWith(expect.objectContaining({
      model: "gpt-audio",
      modalities: ["text", "audio"],
    }));
  });

  it("handles missing audio data gracefully", async () => {
    mockChatCreate.mockResolvedValue({
      choices: [{ message: { content: "text response" } }],
    });

    const result = await voiceChat(Buffer.from("test"));
    expect(result.transcript).toBe("text response");
    expect(result.audioResponse).toBeInstanceOf(Buffer);
  });
});

describe("textToSpeech", () => {
  beforeEach(() => {
    mockChatCreate.mockReset();
  });

  it("returns audio buffer from text input", async () => {
    mockChatCreate.mockResolvedValue({
      choices: [{
        message: {
          audio: { data: Buffer.from("tts-audio").toString("base64") },
        },
      }],
    });

    const result = await textToSpeech("Hello", "alloy", "wav");
    expect(result).toBeInstanceOf(Buffer);
  });
});

describe("speechToText", () => {
  beforeEach(() => {
    mockTranscriptionsCreate.mockReset();
  });

  it("returns transcription text", async () => {
    mockTranscriptionsCreate.mockResolvedValue({ text: "Hello world" });

    const result = await speechToText(Buffer.from("audio-data"), "wav");
    expect(result).toBe("Hello world");
  });
});
