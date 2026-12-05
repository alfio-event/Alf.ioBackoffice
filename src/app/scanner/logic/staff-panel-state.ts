import {CheckInStatus, TicketAndCheckInResult} from "~/app/shared/scan/scan-common";

export interface StaffPanelState {
    /** whether new codes are accepted */
    scanning: boolean;
    /** a check-in (or payment confirmation) request is running */
    checkingIn: boolean;
    /** the code being checked in, or whose result is shown */
    code?: string;
    result?: TicketAndCheckInResult;
}

export type StaffPanelEvent =
    | { type: "scanned", code: string }
    | { type: "checkInCompleted", result: TicketAndCheckInResult }
    | { type: "paymentConfirmationStarted" }
    | { type: "dismissed" };

export const initialStaffPanelState: StaffPanelState = {scanning: true, checkingIn: false};

export function staffPanelReducer(state: StaffPanelState, event: StaffPanelEvent): StaffPanelState {
    switch (event.type) {
        case "scanned":
            if (!state.scanning) {
                return state;
            }
            return {scanning: false, checkingIn: true, code: event.code};
        case "checkInCompleted":
            return {...state, scanning: !mustPay(event.result), checkingIn: false, result: event.result};
        case "paymentConfirmationStarted":
            return {...state, scanning: false, checkingIn: true};
        case "dismissed":
            return initialStaffPanelState;
    }
}

function mustPay(result: TicketAndCheckInResult): boolean {
    return result.result?.status === CheckInStatus.MUST_PAY;
}
