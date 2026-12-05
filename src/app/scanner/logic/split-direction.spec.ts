import {describe, expect, it} from "vitest";
import {splitDirection} from "./split-direction";

describe("splitDirection", () => {
    it("stacks scanner and panel in rows when the area is taller than wide", () => {
        expect(splitDirection(390, 844)).toBe("rows");
    });

    it("puts scanner and panel side by side when the area is wider than tall", () => {
        expect(splitDirection(1180, 820)).toBe("columns");
    });

    it("puts them side by side when the area is square", () => {
        expect(splitDirection(800, 800)).toBe("columns");
    });
});
