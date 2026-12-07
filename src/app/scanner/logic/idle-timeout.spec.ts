import {describe, expect, it} from "vitest";
import {IdleEvent, idleDeadline, idleReducer, IdleState, initialIdleState} from "./idle-timeout";

const TIMEOUT = 10_000;

function run(...events: IdleEvent[]): IdleState {
    return events.reduce(idleReducer, initialIdleState(TIMEOUT));
}

/** the permission has been answered at 1000, the page is shown */
function scanning(...events: IdleEvent[]): IdleState {
    return run({type: "permissionAnswered", at: 1000}, ...events);
}

describe("idle timeout", () => {
    it("uses 10 minutes by default", () => {
        expect(initialIdleState().timeoutMs).toBe(600_000);
    });

    it("doesn't run while the camera permission is being asked", () => {
        const state = run({type: "tick", at: 1_000_000}, {type: "background"}, {type: "foreground", at: 2_000_000});
        expect(state.expired).toBe(false);
        expect(idleDeadline(state)).toBeUndefined();
    });

    it("starts when the permission is answered", () => {
        const state = scanning();
        expect(idleDeadline(state)).toBe(11_000);
        expect(idleReducer(state, {type: "tick", at: 10_999}).expired).toBe(false);
        expect(idleReducer(state, {type: "tick", at: 11_000}).expired).toBe(true);
    });

    it("restarts on every scan, so a session of any length is never interrupted", () => {
        let state = scanning();
        for (let at = 9_000; at < 1_000_000; at += 9_000) {
            state = idleReducer(state, {type: "scanned", at});
            state = idleReducer(state, {type: "tick", at: at + 8_999});
            expect(state.expired).toBe(false);
        }
        expect(idleDeadline(state)).toBe(state.since! + TIMEOUT);
    });

    it("stays expired", () => {
        const state = scanning({type: "tick", at: 11_000});
        expect(idleDeadline(state)).toBeUndefined();
        expect(idleReducer(state, {type: "scanned", at: 12_000})).toBe(state);
        expect(idleReducer(state, {type: "foreground", at: 12_000})).toBe(state);
    });

    describe("background", () => {
        it("doesn't run in background", () => {
            const state = scanning({type: "background"}, {type: "tick", at: 1_000_000});
            expect(state.expired).toBe(false);
            expect(idleDeadline(state)).toBeUndefined();
        });

        it("restarts when the app comes back to the foreground, however long it was away", () => {
            const state = scanning({type: "scanned", at: 5_000}, {type: "background"}, {type: "foreground", at: 1_000_000});
            expect(state.expired).toBe(false);
            expect(idleDeadline(state)).toBe(1_010_000);
        });
    });

    describe("page opened from the scan page", () => {
        it("never expires while the scan page is covered", () => {
            const state = scanning({type: "hidden"}, {type: "tick", at: 1_000_000},
                {type: "background"}, {type: "foreground", at: 2_000_000});
            expect(state.expired).toBe(false);
            expect(idleDeadline(state)).toBeUndefined();
        });

        it("restarts the timer when the scan page is shown again", () => {
            const state = scanning({type: "hidden"}, {type: "shown", at: 500_000});
            expect(idleDeadline(state)).toBe(510_000);
        });

        it("doesn't start the timer when shown before the permission is answered", () => {
            expect(idleDeadline(run({type: "shown", at: 500}))).toBeUndefined();
        });

        it("doesn't start the timer when the permission is answered while covered", () => {
            const state = run({type: "hidden"}, {type: "permissionAnswered", at: 1000});
            expect(idleDeadline(state)).toBeUndefined();
            expect(idleDeadline(idleReducer(state, {type: "shown", at: 2000}))).toBe(12_000);
        });
    });
});
