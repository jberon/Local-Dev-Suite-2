import { describe, it, expect } from "vitest";
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext } from "./carousel";

describe("Carousel", () => {
  it("exports all carousel components", () => {
    expect(Carousel).toBeDefined();
    expect(CarouselContent).toBeDefined();
    expect(CarouselItem).toBeDefined();
    expect(CarouselPrevious).toBeDefined();
    expect(CarouselNext).toBeDefined();
  });

  it("carousel components have correct display names or render properties", () => {
    expect(Carousel).toHaveProperty("$$typeof");
    expect(CarouselContent).toHaveProperty("$$typeof");
    expect(CarouselItem).toHaveProperty("$$typeof");
  });
});
