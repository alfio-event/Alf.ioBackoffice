import {describe, expect, it} from "vitest";
import {initialStaffPanelState, StaffPanelEvent, StaffPanelState, staffPanelReducer} from "./staff-panel-state";
import {CheckInResult, CheckInStatus, TicketAndCheckInResult, UnexpectedError} from "~/app/shared/scan/scan-common";

function result(status: CheckInStatus): TicketAndCheckInResult {
    return new TicketAndCheckInResult(null, new CheckInResult(status, `message for ${status}`));
}

function run(...events: StaffPanelEvent[]): StaffPanelState {
    return events.reduce(staffPanelReducer, initialStaffPanelState);
}

describe("staff panel", () => {
    it("starts scanning, with nothing to show", () => {
        expect(initialStaffPanelState).toEqual({scanning: true, checkingIn: false});
    });

    it("pauses scanning while the check-in of a scanned code is running", () => {
        const state = staffPanelReducer(initialStaffPanelState, {type: "scanned", code: "TICKET-1"});
        expect(state).toEqual({scanning: false, checkingIn: true, code: "TICKET-1"});
    });

    it("shows a successful check-in and resumes scanning", () => {
        const success = result(CheckInStatus.SUCCESS);
        const state = run({type: "scanned", code: "TICKET-1"}, {type: "checkInCompleted", result: success});
        expect(state).toEqual({scanning: true, checkingIn: false, code: "TICKET-1", result: success});
    });

    it("keeps scanning paused when the ticket must be paid", () => {
        const mustPay = result(CheckInStatus.MUST_PAY);
        const state = run({type: "scanned", code: "TICKET-1"}, {type: "checkInCompleted", result: mustPay});
        expect(state).toEqual({scanning: false, checkingIn: false, code: "TICKET-1", result: mustPay});
    });

    it("stays paused while the payment is being confirmed, then resumes with the new result", () => {
        const mustPay = result(CheckInStatus.MUST_PAY);
        const success = result(CheckInStatus.SUCCESS);
        const confirming = run(
            {type: "scanned", code: "TICKET-1"},
            {type: "checkInCompleted", result: mustPay},
            {type: "paymentConfirmationStarted"});
        expect(confirming).toEqual({scanning: false, checkingIn: true, code: "TICKET-1", result: mustPay});

        const confirmed = staffPanelReducer(confirming, {type: "checkInCompleted", result: success});
        expect(confirmed).toEqual({scanning: true, checkingIn: false, code: "TICKET-1", result: success});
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
        expect(state).toEqual({scanning: true, checkingIn: false, code: "TICKET-1", result: error});
    });

    it("ignores codes read while scanning is paused", () => {
        const checkingIn = run({type: "scanned", code: "TICKET-1"});
        expect(staffPanelReducer(checkingIn, {type: "scanned", code: "TICKET-2"})).toBe(checkingIn);

        const mustPay = run({type: "scanned", code: "TICKET-1"}, {type: "checkInCompleted", result: result(CheckInStatus.MUST_PAY)});
        expect(staffPanelReducer(mustPay, {type: "scanned", code: "TICKET-2"})).toBe(mustPay);
    });
});
