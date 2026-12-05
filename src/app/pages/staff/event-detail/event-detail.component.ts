import { ChangeDetectionStrategy, Component, Injectable, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Params } from "@angular/router";
import { RouterExtensions } from "@nativescript/angular";
import { AccountService } from "~/app/shared/account/account.service";
import { Account, AccountType, EventConfiguration, supportsAttendeesSearch } from "~/app/shared/account/account";
import { keepScreenAwake } from "~/app/utils/screenAwake";
import {appBarClassName} from "~/app/utils/systemUtils";

@Component({
    selector: "staff-event-detail",
    providers: [AccountService],
    templateUrl: 'event-detail.html',
    styleUrls: ['./event-detail.scss'],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
@Injectable()
export class StaffEventDetailComponent implements OnInit, OnDestroy {

    isLoading: boolean = true;
    account: Account;
    event: EventConfiguration;
    actionBarTitle: string;
    private releaseScreen: () => void;

    constructor(private route: ActivatedRoute,
                private routerExtensions: RouterExtensions,
                private accountService: AccountService) {
    }

    ngOnInit(): void {
        this.route.params.forEach((params: Params) => {
            let id = params['accountId'];
            let eventId = params['eventId'];
            this.accountService.findAccountById(id).ifPresent(account => {
                this.account = account;
                this.event = this.account.configurations.filter(c => c.key === eventId)[0];
                this.actionBarTitle = this.event.name;
                this.isLoading = false;
            });
        });
        this.releaseScreen = keepScreenAwake();
    }

    ngOnDestroy(): void {
        this.releaseScreen?.();
    }

    onBackTap(): void {
        this.routerExtensions.back();
    }

    get supervisor(): boolean {
        return supportsAttendeesSearch(this.event)
            && this.account.accountType === AccountType.SUPERVISOR;
    }

    search(): void {
        this.routerExtensions.navigate(['/event-detail/', this.account.getKey(), "STAFF", this.event.key, 'search']);
    }

    scan(): void {
        this.routerExtensions.navigate(['/event-detail/', this.account.getKey(), "STAFF", this.event.key, 'scan']);
    }

    protected readonly appBarClassName = appBarClassName;
}
