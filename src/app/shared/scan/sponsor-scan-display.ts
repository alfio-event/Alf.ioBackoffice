import {Ticket} from "./scan-common";

/** id of the ticket built from the badge content before the server has returned the real one */
export const TEMPORARY_TICKET_ID = Number.MIN_VALUE;

export function isTemporaryTicket(ticket?: Ticket | null): boolean {
    return ticket != null && ticket.id === TEMPORARY_TICKET_ID;
}

/** the parts of a sponsor scan shown to the user (framework-free, so the scan list and the lead page share it) */
export interface DisplayedScan {
    code: string;
    ticket?: Ticket | null;
}

const SYNCHRONIZING = "Synchronizing...";

/** the attendee's name: from the server ticket, or from the badge before the sync */
export function scanDisplayName(scan: DisplayedScan): string {
    return scan.ticket != null ? scan.ticket.fullName : SYNCHRONIZING;
}

/** the ticket code: shortened once the server ticket is known */
export function scanDisplayCode(scan: DisplayedScan): string {
    if (scan.ticket == null) {
        return scan.code;
    }
    if (!isTemporaryTicket(scan.ticket)) {
        return scan.ticket.uuid.slice(0, 8).toUpperCase();
    }
    return SYNCHRONIZING;
}
