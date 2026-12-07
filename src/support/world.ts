import { World, type IWorldOptions } from "@cucumber/cucumber";
import type { Browser as PlaywrightBrowser, Page } from "playwright";
import type { Browser as AppiumBrowser } from "webdriverio";
import type { AxiosInstance, AxiosResponse } from "axios";
import type { CreatedBrokerProperty } from "../ui/pages/broker-add-property.page";
import type { BrokerAppProperty } from "../app/pages/broker-app-rent-plan.page";
import type { MonthlyPaymentRange } from "../app/pages/broker-app-calculator.page";
import type { RentSavvyApp } from "../app/components/rent-savvy-app-launcher.component";
import type { SubmittedAppApplication } from "../utils/rent-savvy-app-state";
import type { RentPlanOfferFigures } from "../app/pages/tenant-app-rent-plan-application.page";
import type { FirstMonthPayment } from "../app/pages/tenant-app-rent-plan-activation.page";
import type { CrmSession, GraphqlResult } from "../utils/crm-api";
import type { DeviceNotification } from "../utils/android-notifications";
import type { UiBaselineCheck } from "../utils/ui-baseline";
import type { CrmJobBooking } from "../ui/pages/crm-book-job.page";

export class FrameworkWorld extends World {
  browser?: PlaywrightBrowser;
  page?: Page;
  appDriver?: AppiumBrowser;
  apiClient?: AxiosInstance;
  apiPayload?: Record<string, unknown>;
  apiResponse?: AxiosResponse<unknown>;
  unexpectedBrowserDialogType?: string;
  suppressSensitiveScreenshot = false;
  createdBrokerProperty?: CreatedBrokerProperty;
  rentPlanDiscountPercent?: number;
  brokerAppProperty?: BrokerAppProperty;
  appAgreedRent?: number;
  appRequestedPlanAmount?: number;
  appCalculatorEstimates: Record<string, MonthlyPaymentRange> = {};
  signedInApps = new Set<RentSavvyApp>();
  continuedApplication?: SubmittedAppApplication;
  rentPlanOffer?: RentPlanOfferFigures;
  // Countersigning link from the broker's Notify landlord message, opened in a browser as the landlord.
  landlordCountersignLink?: string;
  // Verification link copied from the broker app after the tenant flags landlord details.
  landlordVerificationLink?: string;
  firstMonthPayment?: FirstMonthPayment;
  // Device notifications already in the shade, and what each journey checkpoint saw arrive.
  seenNotificationIds = new Set<string>();
  notificationCheckpoints: Array<{ app: RentSavvyApp; event: string; notifications: DeviceNotification[] }> = [];
  // Pushes tapped from the shade: where each was expected to open and what it showed.
  // Mismatches found mid-journey that should not stop it; asserted by the scenario's last step.
  journeyFindings: string[] = [];
  // Tenant screens compared with their UI text baselines (src/utils/ui-baseline.ts).
  uiBaselineChecks: UiBaselineCheck[] = [];
  deepLinkChecks: Array<{ app: RentSavvyApp; title: string; body: string; page: string; opened: boolean; landing: string }> = [];
  crmSession?: CrmSession;
  crmBooking?: CrmJobBooking;
  crmJobNumber?: number;
  crmApiResult?: GraphqlResult<unknown>;
  // A second signed-in browser for live-update checks; closed by the After hook.
  crmObserver?: { browser: PlaywrightBrowser; page: Page };
  crmObserverBaseline?: number;

  constructor(options: IWorldOptions) {
    super(options);
  }

  requirePage(): Page {
    if (!this.page) {
      throw new Error("The browser page is not initialized. Check that the scenario has the @ui tag.");
    }
    return this.page;
  }

  requireAppDriver(): AppiumBrowser {
    if (!this.appDriver) {
      throw new Error("The Appium driver is not initialized. Check that the scenario has the @android tag.");
    }
    return this.appDriver;
  }

  requireBrokerAppProperty(): BrokerAppProperty {
    if (!this.brokerAppProperty) {
      throw new Error("The scenario has not added a property in the broker app yet.");
    }
    return this.brokerAppProperty;
  }

  requireCrmSession(): CrmSession {
    if (!this.crmSession) {
      throw new Error("Sign in to the CRM first (Given I am signed in to the CRM as ...).");
    }
    return this.crmSession;
  }

  requireCrmJobNumber(): number {
    if (!this.crmJobNumber) {
      throw new Error("The scenario has not booked a CRM job yet.");
    }
    return this.crmJobNumber;
  }

  requireApiClient(): AxiosInstance {
    if (!this.apiClient) {
      throw new Error("The API client is not initialized. Check that the scenario has the @api tag.");
    }
    return this.apiClient;
  }

  requireCreatedBrokerProperty(): CreatedBrokerProperty {
    if (!this.createdBrokerProperty) {
      throw new Error("The scenario has not created a broker property yet.");
    }
    return this.createdBrokerProperty;
  }
}
