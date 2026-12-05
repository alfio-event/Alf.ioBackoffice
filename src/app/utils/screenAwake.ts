import {allowSleepAgain, keepAwake} from "nativescript-insomnia";

let holders = 0;

/**
 * Keeps the screen on until the returned function is called. Calls can be nested
 * (e.g. the staff event page and the scanner on top of it): the screen may sleep again
 * only once every holder has released it.
 */
export function keepScreenAwake(): () => void {
    if (holders++ === 0) {
        keepAwake().catch(e => console.log("cannot keep the screen awake", e));
    }
    let released = false;
    return () => {
        if (released) {
            return;
        }
        released = true;
        if (--holders === 0) {
            allowSleepAgain().catch(e => console.log("cannot allow the screen to sleep", e));
        }
    };
}
