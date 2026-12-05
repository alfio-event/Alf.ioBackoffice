import {describe, expect, it} from "vitest";
import {initialSponsorPanelState, sponsorPanelReducer} from "./sponsor-panel-state";

describe("sponsor panel", () => {
    it("starts empty", () => {
        expect(initialSponsorPanelState).toEqual({recent: []});
    });

    it("shows the newest scan first, as the latest one", () => {
        let state = sponsorPanelReducer(initialSponsorPanelState, {code: "A", outcome: "OK", at: 1});
        state = sponsorPanelReducer(state, {code: "B", outcome: "DUPLICATE", at: 2});
        expect(state.latest).toEqual({code: "B", outcome: "DUPLICATE", at: 2});
        expect(state.recent).toEqual([
            {code: "B", outcome: "DUPLICATE", at: 2},
            {code: "A", outcome: "OK", at: 1},
        ]);
    });

    it("keeps only the 20 most recent scans", () => {
        let state = initialSponsorPanelState;
        for (let i = 1; i <= 21; i++) {
            state = sponsorPanelReducer(state, {code: `CODE-${i}`, outcome: "OK", at: i});
        }
        expect(state.recent).toHaveLength(20);
        expect(state.recent[0].code).toBe("CODE-21");
        expect(state.recent[19].code).toBe("CODE-2");
    });
});
