import {ChangeDetectionStrategy, Component, EventEmitter, Input, Output} from "@angular/core";
import {
    AdditionalServiceInfo,
    CheckInStatus,
    FieldValueAndDescription,
    statusDescriptions,
    SuccessStatuses,
    TicketAndCheckInResult,
    WarningStatuses
} from "~/app/shared/scan/scan-common";

/** The outcome of a check-in: status, attendee, additional info and, when needed, the payment buttons. */
@Component({
    selector: "check-in-result",
    templateUrl: "./check-in-result.html",
    styleUrls: ["./check-in-result.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class CheckInResultComponent {

    @Input() result: TicketAndCheckInResult;
    /** little room available (the panel also lists previous scans): use a smaller icon */
    @Input() compact = false;
    @Output() confirmPayment = new EventEmitter<void>();
    @Output() dismiss = new EventEmitter<void>();

    get status(): CheckInStatus {
        return this.result?.result?.status ?? CheckInStatus.ERROR;
    }

    get ticket() {
        return this.result?.ticket;
    }

    get message(): string {
        let message = statusDescriptions[this.status];
        if (this.isStatusMustPay()) {
            message += " " + this.result.result.currency + this.result.result.dueAmount;
        }
        return message;
    }

    get statusIcon(): string {
        let code: number = 0xf1f0;
        if (this.isStatusSuccess()) {
            code = 0xf26b;
        } else if (this.isStatusMustPay()) {
            code = 0xf19a;
        } else if (this.isStatusWarning()) {
            code = 0xf1f7;
        }
        return String.fromCharCode(code);
    }

    /** the whole result area takes the colour of the outcome: the configured category colour on success */
    get containerClass(): string {
        if (this.isStatusSuccess()) {
            return "ck-animate ck-" + (this.result.boxColor || "none");
        }
        return this.isStatusError() ? "bg-danger" : "bg-warning";
    }

    get iconClass(): string {
        if (this.compact) {
            return "icon-2x";
        }
        return this.hasAdditionalFields ? "icon-3x" : "icon-4x";
    }

    get additionalServicesInfo(): Array<AdditionalServiceInfo> {
        return this.result?.additionalServices ?? [];
    }

    get additionalFields(): Array<FieldValueAndDescription> {
        return this.result?.fieldsToDisplay ?? [];
    }

    get hasAdditionalFields(): boolean {
        return this.additionalServicesInfo.length > 0 || this.additionalFields.length > 0;
    }

    isStatusSuccess(): boolean {
        return SuccessStatuses.indexOf(this.status) > -1;
    }

    isStatusWarning(): boolean {
        return WarningStatuses.indexOf(this.status) > -1;
    }

    isStatusMustPay(): boolean {
        return this.status === CheckInStatus.MUST_PAY;
    }

    isStatusError(): boolean {
        return !this.isStatusSuccess() && !this.isStatusMustPay() && !this.isStatusWarning();
    }
}
