/** Same values as `ScanResult` in sponsor-scan.ts, which can't be imported here (it pulls in native storage). */
export type SponsorScanOutcome = "OK" | "DUPLICATE" | "INVALID";

export interface SponsorPanelEntry {
    code: string;
    outcome: SponsorScanOutcome;
    at: number;
}

/**
 * The panel lists the event's stored scans (from SponsorScanService); this state only
 * remembers the latest scan of the session, to mark it in the list and report its outcome.
 */
export interface SponsorPanelState {
    latest?: SponsorPanelEntry;
}

export const initialSponsorPanelState: SponsorPanelState = {};

export function sponsorPanelReducer(state: SponsorPanelState, scan: SponsorPanelEntry): SponsorPanelState {
    return {latest: scan};
}

/** The code of the list row to mark: the latest scan, unless it was invalid (no row for it). */
export function highlightedCode(state: SponsorPanelState): string | undefined {
    return state.latest != null && state.latest.outcome !== "INVALID" ? state.latest.code : undefined;
}

export type SponsorStatusKind = "hint" | "ok" | "duplicate" | "invalid";

export interface SponsorStatusLine {
    kind: SponsorStatusKind;
    text: string;
}

const STATUS_LINES: { [outcome in SponsorScanOutcome]: SponsorStatusLine } = {
    OK: {kind: "ok", text: "Scan successful!"},
    DUPLICATE: {kind: "duplicate", text: "Already scanned"},
    INVALID: {kind: "invalid", text: "Invalid code"},
};

/** One line above the list: what to do before the first scan, then the latest scan's outcome. */
export function statusLine(state: SponsorPanelState): SponsorStatusLine {
    if (state.latest == null) {
        return {kind: "hint", text: "Scan the QR code on the badge"};
    }
    return STATUS_LINES[state.latest.outcome];
}

/**
 * Scans as listed in the panel: newest first, so the latest one is in sight.
 * Scans are stored in scan order, which breaks ties (and orders old scans saved without timestamp).
 */
export function newestFirst<T extends { timestamp?: number }>(scans: readonly T[]): T[] {
    return [...scans].reverse().sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
}
