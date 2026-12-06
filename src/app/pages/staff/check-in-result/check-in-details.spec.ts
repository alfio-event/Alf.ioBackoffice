import {describe, expect, it} from "vitest";
import {checkInDetails} from "./check-in-details";
import {AdditionalServiceInfo, TicketFieldValueForAdditionalService} from "~/app/shared/scan/scan-common";

describe("check-in details", () => {
    it("is empty without fields or services", () => {
        expect(checkInDetails(undefined, undefined)).toEqual([]);
        expect(checkInDetails([], [])).toEqual([]);
    });

    it("lists the fields, then the services with their own fields on one line", () => {
        const fields = [
            {name: "company", value: "SmartSolutions", description: ""},
            {name: "country", value: "Switzerland", description: ""},
        ];
        const services = [
            new AdditionalServiceInfo("T-shirt", 2, [
                new TicketFieldValueForAdditionalService("size", "L", 1),
                new TicketFieldValueForAdditionalService("colour", "red", 1),
            ]),
            new AdditionalServiceInfo("Lunch", 1, []),
        ];
        expect(checkInDetails(fields, services)).toEqual([
            {name: "company", value: "SmartSolutions"},
            {name: "country", value: "Switzerland"},
            {name: "2 x T-shirt", value: "size: L · colour: red"},
            {name: "1 x Lunch", value: ""},
        ]);
    });

    it("shows a missing value as empty", () => {
        expect(checkInDetails([{name: "company", value: null, description: ""}], [])).toEqual([{name: "company", value: ""}]);
    });
});
