import {CheckInStatus, SuccessStatuses, TicketAndCheckInResult} from "~/app/shared/scan/scan-common";

/** A successful check-in, as listed under the current result. */
export interface CheckedInEntry {
    uuid: string;
    fullName: string;
    categoryName: string;
    /** the category colour configured on the server, if any */
    boxColor?: string;
}

export interface StaffPanelState {
    /** whether new codes are accepted */
    scanning: boolean;
    /** a check-in (or payment confirmation) request is running */
    checkingIn: boolean;
    /** the code being checked in, or whose result is shown */
    code?: string;
    result?: TicketAndCheckInResult;
    /** this session's successful check-ins, newest first, the current one included */
    history: CheckedInEntry[];
}

export type StaffPanelEvent =
    | { type: "scanned", code: string }
    | { type: "checkInCompleted", result: TicketAndCheckInResult }
    | { type: "paymentConfirmationStarted" }
    | { type: "dismissed" };

export const MAX_CHECK_IN_HISTORY = 50;

/** previous scans shown when the panel is short (phones, tablets in portrait) */
export const COMPACT_HISTORY_SIZE = 2;

export const initialStaffPanelState: StaffPanelState = {scanning: true, checkingIn: false, history: []};

export function staffPanelReducer(state: StaffPanelState, event: StaffPanelEvent): StaffPanelState {
    switch (event.type) {
        case "scanned":
            if (!state.scanning) {
                return state;
            }
            return {scanning: false, checkingIn: true, code: event.code, history: state.history};
        case "checkInCompleted":
            return {
                ...state,
                scanning: !mustPay(event.result),
                checkingIn: false,
                result: event.result,
                history: addToHistory(state.history, event.result),
            };
        case "paymentConfirmationStarted":
            return {...state, scanning: false, checkingIn: true};
        case "dismissed":
            return {...initialStaffPanelState, history: state.history};
    }
}

/**
 * The successful check-ins to list under the current result, newest first:
 * the latest two, or all of them when the panel has room (`expanded`).
 */
export function previousScans(state: StaffPanelState, expanded: boolean): CheckedInEntry[] {
    const previous = isSuccess(state.result) && state.history.length > 0 ? state.history.slice(1) : state.history;
    return expanded ? previous : previous.slice(0, COMPACT_HISTORY_SIZE);
}

export function isSuccess(result: TicketAndCheckInResult | undefined): boolean {
    return SuccessStatuses.indexOf(result?.result?.status) > -1;
}

function addToHistory(history: CheckedInEntry[], result: TicketAndCheckInResult): CheckedInEntry[] {
    const ticket = result?.ticket;
    if (!isSuccess(result) || ticket == null) {
        return history;
    }
    const entry: CheckedInEntry = {
        uuid: ticket.uuid,
        fullName: ticket.fullName,
        categoryName: ticket.categoryName,
        boxColor: result.boxColor,
    };
    return [entry, ...history].slice(0, MAX_CHECK_IN_HISTORY);
}

function mustPay(result: TicketAndCheckInResult): boolean {
    return result?.result?.status === CheckInStatus.MUST_PAY;
}
