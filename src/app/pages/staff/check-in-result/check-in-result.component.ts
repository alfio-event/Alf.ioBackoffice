import {ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, OnChanges, Output, ViewChild} from "@angular/core";
import {EventData, GridLayout, Utils, View} from "@nativescript/core";
import {
    CheckInStatus,
    statusDescriptions,
    SuccessStatuses,
    TicketAndCheckInResult,
    WarningStatuses
} from "~/app/shared/scan/scan-common";
import {CheckInDetail, checkInDetails} from "./check-in-details";
import {ContentFit} from "~/app/scanner/logic/panel-size";

/** The outcome of a check-in: status, attendee, additional info and, when needed, the payment buttons. */
@Component({
    selector: "check-in-result",
    templateUrl: "./check-in-result.html",
    styleUrls: ["./check-in-result.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class CheckInResultComponent implements OnChanges {

    @Input() result: TicketAndCheckInResult;
    /** little height available (phones, tablets in portrait): icon on the left of the text, less padding */
    @Input() compact = false;
    @Output() confirmPayment = new EventEmitter<void>();
    @Output() dismiss = new EventEmitter<void>();
    /** the height the result needs and the height it has (DIPs), whenever either changes */
    @Output() fit = new EventEmitter<ContentFit>();

    /** compact layout: the text didn't fit next to the centred icon, so it takes the whole width */
    wrapText = false;

    @ViewChild("viewport", {read: ElementRef}) private viewport: ElementRef<View>;
    @ViewChild("content", {read: ElementRef}) private content: ElementRef<View>;
    private lastFit?: ContentFit;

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
        return this.details.length > 0 ? "icon-3x" : "icon-4x";
    }

    /** additional fields and services, one line each */
    details: CheckInDetail[] = [];

    ngOnChanges(): void {
        this.wrapText = false;
        this.details = checkInDetails(this.result?.fieldsToDisplay, this.result?.additionalServices);
    }

    /** the centred header measures its text unconstrained: if icon and text are wider than the header, switch to wrapping */
    onHeaderLayoutChanged(args: EventData): void {
        if (this.wrapText) {
            return;
        }
        const header = args.object as GridLayout;
        const icon = header.getChildAt(0);
        const text = header.getChildAt(1);
        if (icon == null || text == null) {
            return;
        }
        const needed = icon.getMeasuredWidth() + icon.effectiveMarginRight + text.getMeasuredWidth();
        if (needed > header.getMeasuredWidth() + 1) {
            this.wrapText = true;
        }
    }

    reportFit(): void {
        const viewport = this.viewport?.nativeElement;
        const content = this.content?.nativeElement;
        if (viewport == null || content == null) {
            return;
        }
        const fit: ContentFit = {
            content: Utils.layout.toDeviceIndependentPixels(content.getMeasuredHeight()),
            viewport: Utils.layout.toDeviceIndependentPixels(viewport.getMeasuredHeight()),
        };
        if (fit.content !== this.lastFit?.content || fit.viewport !== this.lastFit?.viewport) {
            this.lastFit = fit;
            this.fit.emit(fit);
        }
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
