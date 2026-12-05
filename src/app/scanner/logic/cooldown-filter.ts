/**
 * Drops repeated reads of the same text: a text is accepted again only once it has not been
 * seen for `cooldownMs`. Every read, accepted or not, restarts the cooldown for that text,
 * so a code held in front of the camera is reported once.
 */
export class CooldownFilter {
    private readonly lastSeen = new Map<string, number>();

    constructor(private readonly cooldownMs: number) {
    }

    accept(text: string, nowMs: number): boolean {
        const previous = this.lastSeen.get(text);
        this.lastSeen.set(text, nowMs);
        return previous === undefined || nowMs - previous >= this.cooldownMs;
    }

    /**
     * Records a read made while scanning is paused: it extends the cooldown of a text
     * already reported, so a code still in front of the camera isn't reported again on resume,
     * but it doesn't consume a text that was never reported.
     */
    observe(text: string, nowMs: number): void {
        if (this.lastSeen.has(text)) {
            this.lastSeen.set(text, nowMs);
        }
    }
}
