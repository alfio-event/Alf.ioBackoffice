/** Same values as `ScanResult` in sponsor-scan.ts, which can't be imported here (it pulls in native storage). */
export type SponsorScanOutcome = "OK" | "DUPLICATE" | "INVALID";

export interface SponsorPanelEntry {
    code: string;
    outcome: SponsorScanOutcome;
    at: number;
}

export interface SponsorPanelState {
    latest?: SponsorPanelEntry;
    /** this session's scans, newest first */
    recent: SponsorPanelEntry[];
}

export const MAX_RECENT_SCANS = 20;

export const initialSponsorPanelState: SponsorPanelState = {recent: []};

export function sponsorPanelReducer(state: SponsorPanelState, scan: SponsorPanelEntry): SponsorPanelState {
    return {latest: scan, recent: [scan, ...state.recent].slice(0, MAX_RECENT_SCANS)};
}
