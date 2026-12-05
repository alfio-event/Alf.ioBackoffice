import {describe, expect, it} from "vitest";
import {
    COMPACT_HISTORY_SIZE,
    initialStaffPanelState,
    MAX_CHECK_IN_HISTORY,
    previousScans,
    StaffPanelEvent,
    StaffPanelState,
    staffPanelReducer
} from "./staff-panel-state";
import {CheckInResult, CheckInStatus, Ticket, TicketAndCheckInResult, UnexpectedError} from "~/app/shared/scan/scan-common";

function result(status: CheckInStatus): TicketAndCheckInResult {
    return new TicketAndCheckInResult(null, new CheckInResult(status, `message for ${status}`));
}

function ticket(n: number): Ticket {
    return {
        id: n, uuid: `uuid-${n}`, status: "ACQUIRED", firstName: `First${n}`, lastName: `Last${n}`,
        fullName: `First${n} Last${n}`, categoryName: "General Admission",
    };
}

function checkedIn(n: number, boxColor?: string): TicketAndCheckInResult {
    return new TicketAndCheckInResult(ticket(n), new CheckInResult(CheckInStatus.SUCCESS, "ok"), [], [], boxColor);
}

function failed(n: number, status: CheckInStatus): TicketAndCheckInResult {
    return new TicketAndCheckInResult(ticket(n), new CheckInResult(status, "ko"));
}

function run(...events: StaffPanelEvent[]): StaffPanelState {
    return events.reduce(staffPanelReducer, initialStaffPanelState);
}

function scan(n: number, outcome: TicketAndCheckInResult): StaffPanelEvent[] {
    return [{type: "scanned", code: `TICKET-${n}`}, {type: "checkInCompleted", result: outcome}];
}

function uuids(state: StaffPanelState, expanded: boolean): string[] {
    return previousScans(state, expanded).map(e => e.uuid);
}

describe("staff panel", () => {
    it("starts scanning, with nothing to show", () => {
        expect(initialStaffPanelState).toEqual({scanning: true, checkingIn: false, history: []});
    });

    it("pauses scanning while the check-in of a scanned code is running", () => {
        const state = staffPanelReducer(initialStaffPanelState, {type: "scanned", code: "TICKET-1"});
        expect(state).toEqual({scanning: false, checkingIn: true, code: "TICKET-1", history: []});
    });

    it("shows a successful check-in and resumes scanning", () => {
        const success = result(CheckInStatus.SUCCESS);
        const state = run({type: "scanned", code: "TICKET-1"}, {type: "checkInCompleted", result: success});
        expect(state).toEqual({scanning: true, checkingIn: false, code: "TICKET-1", result: success, history: []});
    });

    it("keeps scanning paused when the ticket must be paid", () => {
        const mustPay = result(CheckInStatus.MUST_PAY);
        const state = run({type: "scanned", code: "TICKET-1"}, {type: "checkInCompleted", result: mustPay});
        expect(state).toEqual({scanning: false, checkingIn: false, code: "TICKET-1", result: mustPay, history: []});
    });

    it("stays paused while the payment is being confirmed, then resumes with the new result", () => {
        const mustPay = result(CheckInStatus.MUST_PAY);
        const success = result(CheckInStatus.SUCCESS);
        const confirming = run(
            {type: "scanned", code: "TICKET-1"},
            {type: "checkInCompleted", result: mustPay},
            {type: "paymentConfirmationStarted"});
        expect(confirming).toEqual({scanning: false, checkingIn: true, code: "TICKET-1", result: mustPay, history: []});

        const confirmed = staffPanelReducer(confirming, {type: "checkInCompleted", result: success});
        expect(confirmed).toEqual({scanning: true, checkingIn: false, code: "TICKET-1", result: success, history: []});
    });

    it("clears the result and resumes scanning when a payment is dismissed", () => {
        const state = run(
            {type: "scanned", code: "TICKET-1"},
            {type: "checkInCompleted", result: result(CheckInStatus.MUST_PAY)},
            {type: "dismissed"});
        expect(state).toEqual(initialStaffPanelState);
    });

    it("shows a network error and resumes scanning", () => {
        const error = new UnexpectedError("timeout");
        const state = run({type: "scanned", code: "TICKET-1"}, {type: "checkInCompleted", result: error});
        expect(state).toEqual({scanning: true, checkingIn: false, code: "TICKET-1", result: error, history: []});
    });

    it("ignores codes read while scanning is paused", () => {
        const checkingIn = run({type: "scanned", code: "TICKET-1"});
        expect(staffPanelReducer(checkingIn, {type: "scanned", code: "TICKET-2"})).toBe(checkingIn);

        const mustPay = run({type: "scanned", code: "TICKET-1"}, {type: "checkInCompleted", result: result(CheckInStatus.MUST_PAY)});
        expect(staffPanelReducer(mustPay, {type: "scanned", code: "TICKET-2"})).toBe(mustPay);
    });
});

describe("staff panel history", () => {
    it("records successful check-ins, newest first, with their configured colour", () => {
        const state = run(...scan(1, checkedIn(1, "info")), ...scan(2, checkedIn(2)));
        expect(state.history).toEqual([
            {uuid: "uuid-2", fullName: "First2 Last2", categoryName: "General Admission", boxColor: undefined},
            {uuid: "uuid-1", fullName: "First1 Last1", categoryName: "General Admission", boxColor: "info"},
        ]);
    });

    it("lists the two check-ins before the current one when compact, all of them when expanded", () => {
        const state = run(...[1, 2, 3, 4, 5].flatMap(n => scan(n, checkedIn(n))));
        expect(COMPACT_HISTORY_SIZE).toBe(2);
        expect(uuids(state, false)).toEqual(["uuid-4", "uuid-3"]);
        expect(uuids(state, true)).toEqual(["uuid-4", "uuid-3", "uuid-2", "uuid-1"]);
    });

    it("lists nothing before the first check-in", () => {
        expect(previousScans(initialStaffPanelState, true)).toEqual([]);
        expect(previousScans(run(...scan(1, checkedIn(1))), true)).toEqual([]);
    });

    it("never records failed scans, and keeps listing the successful ones under a failure", () => {
        const state = run(
            ...scan(1, checkedIn(1)),
            ...scan(2, checkedIn(2)),
            ...scan(1, failed(1, CheckInStatus.ALREADY_CHECK_IN)),
            ...scan(3, new UnexpectedError("timeout")));
        expect(state.history.map(e => e.uuid)).toEqual(["uuid-2", "uuid-1"]);
        expect(uuids(state, false)).toEqual(["uuid-2", "uuid-1"]);
    });

    it("lists the latest check-ins while the next one is running", () => {
        const state = run(...scan(1, checkedIn(1)), ...scan(2, checkedIn(2)), {type: "scanned", code: "TICKET-3"});
        expect(uuids(state, false)).toEqual(["uuid-2", "uuid-1"]);
    });

    it("records a ticket once its payment is confirmed, not when it must be paid", () => {
        const mustPay = run(...scan(1, checkedIn(1)), ...scan(2, failed(2, CheckInStatus.MUST_PAY)));
        expect(mustPay.history.map(e => e.uuid)).toEqual(["uuid-1"]);
        expect(uuids(mustPay, false)).toEqual(["uuid-1"]);

        const confirmed = run(
            ...scan(1, checkedIn(1)),
            ...scan(2, failed(2, CheckInStatus.MUST_PAY)),
            {type: "paymentConfirmationStarted"},
            {type: "checkInCompleted", result: checkedIn(2)});
        expect(confirmed.history.map(e => e.uuid)).toEqual(["uuid-2", "uuid-1"]);
        expect(uuids(confirmed, false)).toEqual(["uuid-1"]);
    });

    it("keeps the history when a payment is dismissed", () => {
        const state = run(...scan(1, checkedIn(1)), ...scan(2, failed(2, CheckInStatus.MUST_PAY)), {type: "dismissed"});
        expect(state.result).toBeUndefined();
        expect(uuids(state, false)).toEqual(["uuid-1"]);
    });

    it("keeps at most the latest check-ins of the session", () => {
        const count = MAX_CHECK_IN_HISTORY + 5;
        const state = run(...Array.from({length: count}, (_, i) => scan(i, checkedIn(i))).flat());
        expect(state.history.length).toBe(MAX_CHECK_IN_HISTORY);
        expect(state.history[0].uuid).toBe(`uuid-${count - 1}`);
        expect(state.history[MAX_CHECK_IN_HISTORY - 1].uuid).toBe(`uuid-${count - MAX_CHECK_IN_HISTORY}`);
    });
});
