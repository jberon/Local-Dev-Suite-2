import { describe, it, expect } from "vitest";
import { RingBuffer } from "../agent-queue/ring-buffer";

describe("RingBuffer", () => {
  it("should add and retrieve items", () => {
    const buffer = new RingBuffer<number>(5);
    buffer.push(1);
    buffer.push(2);
    expect(buffer.toArray()).toEqual([1, 2]);
  });

  it("should respect capacity limit", () => {
    const buffer = new RingBuffer<number>(3);
    buffer.push(1);
    buffer.push(2);
    buffer.push(3);
    buffer.push(4);
    expect(buffer.toArray()).toEqual([2, 3, 4]);
    expect(buffer.length).toBe(3);
  });

  it("should return correct size", () => {
    const buffer = new RingBuffer<number>(10);
    expect(buffer.length).toBe(0);
    buffer.push(1);
    expect(buffer.length).toBe(1);
  });

  it("should handle empty buffer", () => {
    const buffer = new RingBuffer<string>(5);
    expect(buffer.toArray()).toEqual([]);
    expect(buffer.length).toBe(0);
  });

  it("should clear all items", () => {
    const buffer = new RingBuffer<number>(5);
    buffer.push(1);
    buffer.push(2);
    buffer.clear();
    expect(buffer.length).toBe(0);
    expect(buffer.toArray()).toEqual([]);
  });

  it("should wrap around correctly", () => {
    const buffer = new RingBuffer<number>(3);
    for (let i = 1; i <= 10; i++) buffer.push(i);
    expect(buffer.toArray()).toEqual([8, 9, 10]);
  });

  it("should support slice", () => {
    const buffer = new RingBuffer<number>(5);
    buffer.push(10);
    buffer.push(20);
    buffer.push(30);
    expect(buffer.slice(1)).toEqual([20, 30]);
    expect(buffer.slice(0, 2)).toEqual([10, 20]);
  });
});
