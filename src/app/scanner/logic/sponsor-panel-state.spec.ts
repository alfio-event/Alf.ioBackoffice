import {describe, expect, it} from "vitest";
import {highlightedCode, initialSponsorPanelState, newestFirst, sponsorPanelReducer, statusLine} from "./sponsor-panel-state";

describe("sponsor panel", () => {
    it("starts with no scan, prompting to scan a badge", () => {
        expect(initialSponsorPanelState).toEqual({});
        expect(highlightedCode(initialSponsorPanelState)).toBeUndefined();
        expect(statusLine(initialSponsorPanelState)).toEqual({kind: "hint", text: "Scan the QR code on the badge"});
    });

    it("keeps only the latest scan", () => {
        let state = sponsorPanelReducer(initialSponsorPanelState, {code: "A", outcome: "OK", at: 1});
        state = sponsorPanelReducer(state, {code: "B", outcome: "DUPLICATE", at: 2});
        expect(state).toEqual({latest: {code: "B", outcome: "DUPLICATE", at: 2}});
    });

    it("marks a successful scan in the list", () => {
        const state = sponsorPanelReducer(initialSponsorPanelState, {code: "A", outcome: "OK", at: 1});
        expect(highlightedCode(state)).toBe("A");
        expect(statusLine(state)).toEqual({kind: "ok", text: "Scan successful!"});
    });

    it("marks the existing row of a duplicate scan", () => {
        const state = sponsorPanelReducer(initialSponsorPanelState, {code: "A", outcome: "DUPLICATE", at: 1});
        expect(highlightedCode(state)).toBe("A");
        expect(statusLine(state)).toEqual({kind: "duplicate", text: "Already scanned"});
    });

    it("marks no row for an invalid scan, but reports it", () => {
        let state = sponsorPanelReducer(initialSponsorPanelState, {code: "A", outcome: "OK", at: 1});
        state = sponsorPanelReducer(state, {code: "not a ticket", outcome: "INVALID", at: 2});
        expect(highlightedCode(state)).toBeUndefined();
        expect(statusLine(state)).toEqual({kind: "invalid", text: "Invalid code"});
    });
});

describe("panel scan order", () => {
    it("lists the newest scan first", () => {
        const scans = [{code: "A", timestamp: 1}, {code: "B", timestamp: 3}, {code: "C", timestamp: 2}];
        expect(newestFirst(scans).map(s => s.code)).toEqual(["B", "C", "A"]);
    });

    it("uses scan order for equal or missing timestamps", () => {
        const scans = [{code: "A"}, {code: "B"}, {code: "C", timestamp: 5}, {code: "D", timestamp: 5}];
        expect(newestFirst(scans).map(s => s.code)).toEqual(["D", "C", "B", "A"]);
    });

    it("does not change the stored list", () => {
        const scans = [{code: "A", timestamp: 1}, {code: "B", timestamp: 2}];
        newestFirst(scans);
        expect(scans.map(s => s.code)).toEqual(["A", "B"]);
    });
});
