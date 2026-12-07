/**
 * How much of a stacked (portrait) scanner screen the result panel gets: "normal" leaves most of it
 * to the camera, "large" gives the panel more when the result doesn't fit.
 */
export type PanelSize = "normal" | "large";

/** heights (same unit, e.g. DIPs) of the result's content and of the area it has, in the panel size currently shown */
export interface ContentFit {
    content: number;
    viewport: number;
}

/** measurement rounding: a content this much taller than its viewport still fits */
const TOLERANCE = 1;

/**
 * The panel grows as soon as the result overflows, and shrinks back only for a result that would
 * fit the normal panel (`normalViewport`, the result area measured last time the panel was normal),
 * so it doesn't flip back and forth.
 */
export function nextPanelSize(current: PanelSize, fit: ContentFit, normalViewport?: number): PanelSize {
    if (current === "normal") {
        return fit.content > fit.viewport + TOLERANCE ? "large" : "normal";
    }
    return normalViewport != null && fit.content <= normalViewport + TOLERANCE ? "normal" : "large";
}
