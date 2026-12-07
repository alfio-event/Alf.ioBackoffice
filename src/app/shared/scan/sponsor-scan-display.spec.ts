import {describe, expect, it} from "vitest";
import {Ticket} from "./scan-common";
import {isTemporaryTicket, scanDisplayCode, scanDisplayName, TEMPORARY_TICKET_ID} from "./sponsor-scan-display";

const CODE = "52a761ae-f5fc-4fcc-abe5-4b21d05ff984";

function ticket(id: number, uuid: string): Ticket {
    return {id, uuid, status: "", firstName: "Amelia", lastName: "Tmp", fullName: "Amelia Tmp", categoryName: ""};
}

describe("sponsor scan display", () => {
    it("before any ticket shows the full scanned code", () => {
        expect(scanDisplayName({code: CODE, ticket: null})).toBe("Synchronizing...");
        expect(scanDisplayCode({code: CODE, ticket: null})).toBe(CODE);
    });

    it("with the ticket read from the badge shows the name, the code once synced", () => {
        const scan = {code: CODE, ticket: ticket(TEMPORARY_TICKET_ID, "")};
        expect(isTemporaryTicket(scan.ticket)).toBe(true);
        expect(scanDisplayName(scan)).toBe("Amelia Tmp");
        expect(scanDisplayCode(scan)).toBe("Synchronizing...");
    });

    it("with the server ticket shows the name and the short code", () => {
        const scan = {code: CODE, ticket: ticket(42, CODE)};
        expect(isTemporaryTicket(scan.ticket)).toBe(false);
        expect(scanDisplayName(scan)).toBe("Amelia Tmp");
        expect(scanDisplayCode(scan)).toBe("52A761AE");
    });

    it("keeps the temporary id through storage (JSON)", () => {
        const stored = JSON.parse(JSON.stringify(ticket(TEMPORARY_TICKET_ID, ""))) as Ticket;
        expect(isTemporaryTicket(stored)).toBe(true);
    });
});
