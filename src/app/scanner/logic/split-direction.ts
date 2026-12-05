export type SplitDirection = "rows" | "columns";

/**
 * How the scanner (60%) and the panel (40%) share the available area:
 * stacked in rows when it's taller than wide, side by side otherwise.
 */
export function splitDirection(width: number, height: number): SplitDirection {
    return height > width ? "rows" : "columns";
}
