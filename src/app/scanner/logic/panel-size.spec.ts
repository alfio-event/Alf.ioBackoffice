import {describe, expect, it} from "vitest";
import {nextPanelSize} from "./panel-size";

describe("panel size", () => {
    it("stays normal while the result fits", () => {
        expect(nextPanelSize("normal", {content: 150, viewport: 160})).toBe("normal");
        expect(nextPanelSize("normal", {content: 160.5, viewport: 160})).toBe("normal");
    });

    it("grows when the result overflows", () => {
        expect(nextPanelSize("normal", {content: 220, viewport: 160})).toBe("large");
    });

    it("stays large while the result would not fit the normal panel", () => {
        expect(nextPanelSize("large", {content: 220, viewport: 260}, 160)).toBe("large");
    });

    it("shrinks back for a result that fits the normal panel", () => {
        expect(nextPanelSize("large", {content: 140, viewport: 260}, 160)).toBe("normal");
    });

    it("stays large when the normal panel was never measured", () => {
        expect(nextPanelSize("large", {content: 10, viewport: 260})).toBe("large");
    });
});
