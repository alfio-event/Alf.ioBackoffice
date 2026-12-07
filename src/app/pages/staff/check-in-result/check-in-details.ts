import {AdditionalServiceInfo, FieldValueAndDescription} from "~/app/shared/scan/scan-common";

/** One line of the extra information shown with a check-in result: a short label and its value. */
export interface CheckInDetail {
    name: string;
    value: string;
}

/**
 * The ticket's additional fields, then its additional services ("2 x T-shirt"), one line each,
 * so they can be shown as a two-column table.
 */
export function checkInDetails(fields: FieldValueAndDescription[] | undefined,
                               services: AdditionalServiceInfo[] | undefined): CheckInDetail[] {
    const fieldLines = (fields ?? []).map(f => ({name: f.name, value: f.value ?? ""}));
    const serviceLines = (services ?? []).map(s => ({
        name: `${s.count} x ${s.name}`,
        value: (s.fields ?? []).map(f => `${f.fieldName}: ${f.fieldValue}`).join(" · "),
    }));
    return [...fieldLines, ...serviceLines];
}
