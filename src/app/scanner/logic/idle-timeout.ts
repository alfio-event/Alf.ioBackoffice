/**
 * The scan page is left after this long in foreground without scans, so that a phone forgotten on it
 * doesn't keep the camera, the decoder and the screen on. Long enough for the quiet moments of a real
 * scanning session (people arrive in waves, a booth is empty during talks), short enough to save most
 * of the battery a forgotten phone would drain. Restarting is one tap on the Scan button.
 */
export const IDLE_TIMEOUT_MS = 10 * 60_000;

/**
 * Inactivity tracking of the scan page. The inactivity period runs only while the page is shown, the
 * app is in foreground and the camera permission has been answered (until then the system dialog may
 * be on screen). In background the camera is off already, so nothing is wasted: coming back to the
 * foreground starts a new period, and the camera resumes.
 */
export interface IdleState {
    readonly timeoutMs: number;
    /** the camera permission has been granted or denied */
    readonly ready: boolean;
    /** the scan page is the visible page (not covered by a page opened from it) */
    readonly shown: boolean;
    readonly foreground: boolean;
    /** start of the current inactivity period; undefined while it doesn't run */
    readonly since?: number;
    /** final: the page is to be left */
    readonly expired: boolean;
}

export type IdleEvent =
    | { type: "permissionAnswered", at: number }
    | { type: "shown", at: number }
    | { type: "hidden" }
    | { type: "scanned", at: number }
    | { type: "background" }
    | { type: "foreground", at: number }
    /** the deadline has been reached, as far as the timer knows */
    | { type: "tick", at: number };

export function initialIdleState(timeoutMs: number = IDLE_TIMEOUT_MS): IdleState {
    return {timeoutMs, ready: false, shown: true, foreground: true, expired: false};
}

export function idleReducer(state: IdleState, event: IdleEvent): IdleState {
    if (state.expired) {
        return state;
    }
    switch (event.type) {
        case "permissionAnswered":
            return restart({...state, ready: true}, event.at);
        case "shown":
            // back from a page opened from the scan page
            return restart({...state, shown: true}, event.at);
        case "hidden":
            return {...state, shown: false, since: undefined};
        case "scanned":
            return state.since === undefined ? state : {...state, since: event.at};
        case "background":
            return {...state, foreground: false, since: undefined};
        case "foreground":
            return restart({...state, foreground: true}, event.at);
        case "tick":
            if (state.since !== undefined && event.at - state.since >= state.timeoutMs) {
                return {...state, expired: true};
            }
            return state;
    }
}

/** when to send the next `tick`, if a timer is needed */
export function idleDeadline(state: IdleState): number | undefined {
    if (state.expired || state.since === undefined) {
        return undefined;
    }
    return state.since + state.timeoutMs;
}

/** a new inactivity period starts now, if it can run */
function restart(state: IdleState, now: number): IdleState {
    const running = state.ready && state.shown && state.foreground;
    return {...state, since: running ? now : undefined};
}
