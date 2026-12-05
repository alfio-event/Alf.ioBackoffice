import {describe, expect, it} from "vitest";
import {CooldownFilter} from "./cooldown-filter";

function heldInFrontOfTheCamera(): CooldownFilter {
    const filter = new CooldownFilter(2000);
    expect(filter.accept("ABC", 10_000)).toBe(true);
    // still in front of the camera: every read extends the cooldown
    expect(filter.accept("ABC", 11_500)).toBe(false);
    expect(filter.accept("ABC", 13_000)).toBe(false);
    return filter;
}

describe("CooldownFilter", () => {
    it("keeps rejecting a code while it is still seen within the cooldown", () => {
        expect(heldInFrontOfTheCamera().accept("ABC", 14_999)).toBe(false);
    });

    it("accepts a code again once it has been out of sight for the whole cooldown", () => {
        expect(heldInFrontOfTheCamera().accept("ABC", 15_000)).toBe(true);
    });

    it("never blocks a code because of a different one", () => {
        const filter = new CooldownFilter(2000);
        expect(filter.accept("ABC", 10_000)).toBe(true);
        expect(filter.accept("XYZ", 10_100)).toBe(true);
        expect(filter.accept("ABC", 10_200)).toBe(false);
        expect(filter.accept("DEF", 10_300)).toBe(true);
    });

    it("while paused, keeps extending the cooldown of codes already reported", () => {
        const filter = new CooldownFilter(2000);
        expect(filter.accept("ABC", 10_000)).toBe(true);
        // scanning paused, the badge is still in front of the camera
        filter.observe("ABC", 11_000);
        filter.observe("ABC", 12_500);
        // scanning resumed
        expect(filter.accept("ABC", 13_000)).toBe(false);
    });

    it("while paused, doesn't use up codes that were never reported", () => {
        const filter = new CooldownFilter(2000);
        filter.observe("NEW", 10_000);
        expect(filter.accept("NEW", 10_500)).toBe(true);
    });
});
