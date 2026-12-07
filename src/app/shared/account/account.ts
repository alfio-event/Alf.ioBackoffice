
export class Account {
    url: string;
    apiKey: string;
    accountType: AccountType;
    configurations: Array<EventConfiguration>;
    userConfiguration: UserConfiguration;
    lastUpdate: Date;
    eventName?: string;
    configurationUrl?: string;
    description: string;

    getKey(): string {
        let prefix = this.apiKey;
        return `${prefix}@${this.url}`;
    }

    containsEvent(key: String): boolean {
        return this.configurations?.some(ec => ec.key === key);
    }

    get title(): string {
        return this.description;
    }

}

export interface UserConfiguration {
  operatorNickname: string;
  additionalButtons: Array<AdditionalButton>;
}

export const EMPTY_USER_CONFIGURATION: UserConfiguration = {operatorNickname: null, additionalButtons: []};

export interface AdditionalButton {
  text: string;
  linkGenerationEndpoint: string;
  basicAuthUsername: string;
  basicAuthPassword: string;
}

export class ScannedAccount {
    constructor(public url: string,
                public username: string,
                public password: string,
                public apiKey: string,
                public eventName?: string,
                public configurationUrl?: string) {
    }
}

export class EventConfiguration {
    key: string;
    imageUrl: string;
    name: string;
    url: string;
    begin: Date;
    end: Date;
    oneDay: boolean;
    location: string;
    apiVersion: number;
}

export enum AccountType {
    STAFF,
    SUPERVISOR,
    SPONSOR
}

export interface ImageContainer {
    image: string;
}

export class EventConfigurationSelection implements ImageContainer {
    public image: string;
    constructor(public eventConfiguration: EventConfiguration, public selected: boolean) { }
}

export class EventWithImage implements ImageContainer {
    constructor(public eventConfiguration: EventConfiguration, public image: string) {}
}

export class AccountResponse {
    constructor(private account: Account, private existing: boolean) { }

    getAccount() {
        return this.account;
    }

    isExisting() {
        return this.existing;
    }
}

export class RemoteAccount {
    description: string;
    userType: string;
}

export class AccountsArray {

    constructor(private accounts: Array<Account>) {}


    getAllAccounts(): Array<Account> {
        return this.accounts;
    }

    get(key: string): Maybe<Account> {
        try {
            return this.find(key).map(pair => pair.second);
        } catch (e) {
            console.log(e);
            return new Nothing<Account>();
        }
    }

    set(key: string, value: Account): void {
        let existing = this.find(key);
        if (existing.isPresent()) {
            this.accounts[existing.value.first] = existing.value.second;
        } else {
            this.accounts.push(value);
        }
    }

    private find(key: string): Maybe<Pair<number, Account>> {
        let result = this.accounts.map((v, i) => new Pair(i, v)).filter(a => a.second.getKey() === key);
        if (result.length > 0) {
            return new Some(result[0]);
        }
        return new Nothing<Pair<number, Account>>();
    }
}

export class Pair<X, Y> {
    constructor(public first: X, public second: Y) {}
}

export interface Maybe<X> {
    value: X;
    isPresent(): boolean;
    orElse(other: () => X): X;
    map<Y>(mapper: (X) => Y): Maybe<Y>;
    ifPresent(consumer: (X) => void);
}

export class Nothing<X> implements Maybe<X> {
    public value: X = undefined;

    isPresent(): boolean {
        return false;
    }
    orElse(other: () => X): X {
        return other.apply(other);
    }
    map(mapper: (X) => any): Maybe<any> {
        return this;
    }
    ifPresent(consumer: (X) => void) {}
}

export class Some<X> implements Maybe<X> {
    constructor(public value: X) {}

    isPresent(): boolean {
        return typeof this.value !== "undefined" && this.value !== null;
    }

    orElse(other: () => X): X {
        return this.value;
    }

    map<Y>(mapper: (X) => Y): Some<Y> {
        return new Some<Y>(mapper.apply(this, [this.value]));
    }

    ifPresent(consumer: (X) => void) {
        if (this.isPresent()) {
            consumer(this.value);
        }
    }
}

export function supportsAttendeesSearch(event: EventConfiguration): boolean {
    return event.apiVersion >= 204;
}

/**
 * Reads the content of an account QR code: a JSON object with `baseUrl` and either `apiKey`
 * or `username` and `password`.
 */
export function parseScannedAccount(text: string): Maybe<ScannedAccount> {
    if (!text) {
        return new Nothing<ScannedAccount>();
    }
    try {
        const scanResult = JSON.parse(text);
        const isUndefined = (value: any) => typeof value === "undefined";
        if (isUndefined(scanResult.baseUrl)
            || [scanResult.username, scanResult.apiKey].every(isUndefined)
            || (!isUndefined(scanResult.username) && isUndefined(scanResult.password))) {
            return new Nothing<ScannedAccount>();
        }
        return new Some<ScannedAccount>(new ScannedAccount(scanResult.baseUrl, scanResult.username, scanResult.password,
            scanResult.apiKey, scanResult.eventName, scanResult.configurationUrl));
    } catch (e) {
        return new Nothing<ScannedAccount>();
    }
}
