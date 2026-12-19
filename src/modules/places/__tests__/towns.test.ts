import { describe, expect, it } from "vitest";
import { townNear } from "@/modules/places";

describe("the nearest town", () => {
  it("names a suburb with its city, so two in London both say so", () => {
    expect(townNear({ lat: 51.4655, lng: -0.1066 })).toBe("Brixton, London, United Kingdom");
    expect(townNear({ lat: 51.5362, lng: -0.103 })).toBe("Islington, London, United Kingdom");
    expect(townNear({ lat: 51.5085, lng: -0.1257 })).toBe("London, United Kingdom");
  });

  it("names a town on its own once it's well clear of a city", () => {
    expect(townNear({ lat: -32.927, lng: 151.777 })).toBe("Newcastle, Australia");
    expect(townNear({ lat: 59.91, lng: 10.75 })).toBe("Oslo, Norway");
  });

  it("doesn't say the same thing twice", () => {
    expect(townNear({ lat: 1.29, lng: 103.85 })).toMatch(/Singapore$/);
    expect(townNear({ lat: 1.29, lng: 103.85 })).not.toMatch(/Singapore, Singapore/);
  });

  it("says near when it's a long way out, and nothing in the middle of an ocean", () => {
    expect(townNear({ lat: -25.34, lng: 131.04 })).toMatch(/^Near .*Australia$/);
    expect(townNear({ lat: -40, lng: -120 })).toBeNull();
  });

  it("works either side of the date line", () => {
    expect(townNear({ lat: -18.14, lng: 178.44 })).toMatch(/Suva, Fiji$/);
  });
});
