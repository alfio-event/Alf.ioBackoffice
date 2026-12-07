import {SponsorScan} from '~/app/shared/scan/sponsor-scan';
import {ChangeDetectionStrategy, Component, ElementRef, Injectable, NgZone, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {ActivatedRoute, Params} from "@angular/router";
import {ListViewComponent, RouterExtensions} from "@nativescript/angular";
import {AccountService} from "~/app/shared/account/account.service";
import {SponsorScanService} from "~/app/shared/scan/sponsor-scan.service";
import {Account, AdditionalButton, EventConfiguration} from "~/app/shared/account/account";
import * as Email from "@nativescript/email";
import {encodeBase64} from '~/app/utils/network-util';
import {FeedbackService} from '~/app/shared/notification/feedback.service';
import {Observable, Subject} from 'rxjs';
import {timeout} from 'rxjs/operators';
import {Application} from "@nativescript/core/application";
import {ItemEventData, ListView, ObservableArray, Page, TapGestureEventData} from '@nativescript/core';
import {openUrl} from "@nativescript/core/utils";
import {appBarClassName, logIfDevMode} from "~/app/utils/systemUtils";
import {PullToRefresh} from "@nativescript-community/ui-pulltorefresh";

@Component({
    selector: "sponsor-event-detail",
    templateUrl: './event-detail.html',
    styleUrls: ['./event-detail-common.scss'],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
@Injectable()
export class SponsorEventDetailComponent implements OnInit, OnDestroy {

    account: Account;
    event: EventConfiguration;
    scans = new ObservableArray<SponsorScan>();
    private dataReceived = new Subject<Date>();
    @ViewChild("scanList", { static: false })
    private scanView: ElementRef<ListView>;

    constructor(private route: ActivatedRoute,
                private routerExtensions: RouterExtensions,
                private accountService: AccountService,
                private page: Page,
                private sponsorScanService: SponsorScanService,
                private ngZone: NgZone,
                private feedbackService: FeedbackService) {
    }

    onBackTap(): void {
        this.routerExtensions.back();
    }

    ngOnInit(): void {
        // back from the scan page: on Android the list may not show the new scans otherwise
        this.page.on(Page.navigatedToEvent, this.forceRefreshList, this);
        this.route.params.subscribe((params: Params) => {
            logIfDevMode("params", params['accountId'], params['eventId']);
            let id = params['accountId'];
            let eventId = params['eventId'];
            this.accountService.findAccountById(id).ifPresent(account => {
                this.account = account;
                this.event = this.account.configurations.filter(c => c.key === eventId)[0];
                this.sponsorScanService.destroyForEvent(this.event.key);
                this.sponsorScanService.getForEvent(this.event.key, this.account).subscribe(list => {
                    console.log("received ", list.length);
                    this.scans.splice(0, this.scans.length, ...list);
                    this.dataReceived.next(new Date());
                });
                let list = this.sponsorScanService.loadInitial(this.event.key);
                if (list) {
                    this.scans.push(...list);
                }
            });
        });
    }

    ngOnDestroy(): void {
        this.page.off(Page.navigatedToEvent, this.forceRefreshList, this);
        if (this.event && this.event.key) {
            this.sponsorScanService.destroyForEvent(this.event.key);
            this.sponsorScanService.persistPendingScans(this.event.key, this.account);
        }
    }

    requestQrScan(): void {
        this.routerExtensions.navigate(['/event-detail/', this.account.getKey(), "SPONSOR", this.event.key, 'scan']);
    }

    private forceRefreshList(): void {
        if (Application.android && this.scanView != null) {
            setTimeout(() => {
                this.scanView.nativeElement.refresh();
                console.log("forced scanView refresh...");
            });
        }
    }

    forceUpload(): void {
        this.sponsorScanService.forceProcess(this.event.key, this.account);
    }

    // from http://stackoverflow.com/a/12646864
    shuffleArray<T>(array: ObservableArray<T>): void {
        for (let i = array.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            let temp = array.getItem(i);
            array.setItem(i, array.getItem(j));
            array.setItem(j, temp);
        }
    }

    shuffle(): void {
        this.shuffleArray(this.scans);
    }

    sendByEmail(): void {
        let file = encodeBase64(this.scans.map(s => s.code).join('\n'));
        Email.compose({
            subject: `Data for event ${this.event.name}`,
            body: `Here attached the scanned data from account ${this.account.description}`,
            to: [],
            attachments: [
                {
                    fileName: `${this.event.key}-attendees.txt`,
                    path: `base64://${file}`,
                    mimeType: 'text/plain'
                }],
            appPickerTitle: 'Compose with..' // for Android, default: 'Open with..'
        }).then(
            function() {
                console.log("Email composer closed");
            }, function(err) {
                console.log("Error: " + err);
            });
    }

    select(eventData: ItemEventData): void {
        let item = this.scans.getItem(eventData.index);
        if (item.code != null) {
            this.routerExtensions.navigate(['/attendee-detail/', this.account.getKey(), this.event.key, item.code]);
        }
    }

    private listenToChanges(): Observable<Date> {
        return this.dataReceived.asObservable();
    }

    onPullToRefreshInitiated(args: {object: PullToRefresh}) {
        const pullToRefresh = args.object;
        pullToRefresh.refreshing = true;
        this.forceUpload();
        this.listenToChanges() // not ideal, but it's the best we can do with the current implementation
            .pipe(timeout(2000))
            .subscribe({
                next: d => this.ngZone.run(() => {
                    pullToRefresh.refreshing = false;
                }),
                error: () => this.ngZone.run(() => {
                    pullToRefresh.refreshing = false;
                    // the template has no #scanList: scanView is undefined
                    if (this.scanView?.nativeElement?.ios) {
                        this.scanView.nativeElement.scrollToIndex(0);
                    }
                })
            });
    }

    get rowLayout(): string {
        return this.scans.length > 0 ? "70, *, auto, 70" : "70, 10, *, 70";
    }

    get additionalButton(): AdditionalButton | null {
      const additionalButtons = this.account.userConfiguration?.additionalButtons;
      if (additionalButtons != null && additionalButtons.length > 0) {
        // get first
        return additionalButtons[0];
      }
      return null;
    }

  additionalButtonTap($event: TapGestureEventData) {
    this.sponsorScanService.retrieveCustomLink(this.additionalButton)
      .subscribe(res => {
        if (res.authenticatedLink != null) {
          const result = openUrl(res.authenticatedLink);
          if (!result) {
            this.feedbackService.warning("Unable to open link");
          }
        }
      });
  }

    protected readonly appBarClassName = appBarClassName;
}
