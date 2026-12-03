import type { RentSavvyApp } from "../components/rent-savvy-app-launcher.component";
import type { RentSavvyAppScreen } from "./rent-savvy-app-screen";

interface AppScreenRoute {
  open: (screen: RentSavvyAppScreen) => Promise<void>;
  // Text that only appears once the screen has rendered.
  readyText: string;
}

// The broker header icons have no accessibility label, so they are tapped by screen position.
const brokerProfileIcon = [116 / 1080, 158 / 2400] as const;
const brokerHomeAnalyticsIcon = [850 / 1080, 158 / 2400] as const;
const brokerPropertyFiltersIcon = [957 / 1080, 336 / 2400] as const;

const brokerScreens: Record<string, AppScreenRoute> = {
  Home: { open: async () => undefined, readyText: "Send a new rent plan" },
  Profile: {
    open: (screen) => screen.tapAtScreenRatio(...brokerProfileIcon),
    readyText: "Personal Details"
  },
  Analytics: {
    open: (screen) => screen.tapAtScreenRatio(...brokerHomeAnalyticsIcon),
    readyText: "Key performance indicators"
  },
  Earnings: {
    open: (screen) => screen.tapDescription("View details"),
    readyText: "YTD Earnings"
  },
  "Get Paid": {
    open: (screen) => screen.tapDescriptionStartingWith("Request"),
    readyText: "Two ways money reaches you"
  },
  "Rent Plan drafts": {
    open: (screen) => screen.tapDescriptionStartingWith("Send a"),
    readyText: "Create New"
  },
  "New Rent Plan": {
    open: async (screen) => {
      await screen.tapDescriptionStartingWith("Send a");
      await screen.tapDescription("Create New");
    },
    readyText: "Client details"
  },
  "Rent Plan Calculator": {
    open: (screen) => screen.tapDescriptionStartingWith("Estimate"),
    readyText: "Annual Listing Price"
  },
  Pipeline: { open: (screen) => screen.tapDescription("Pipeline"), readyText: "In progress" },
  "Active applications": {
    open: (screen) => screen.tapDescription("Active applications"),
    readyText: "In progress"
  },
  Commissions: {
    open: (screen) => screen.tapDescription("Commission links"),
    readyText: "Commissions"
  },
  Renewals: { open: (screen) => screen.tapDescription("Renewals due"), readyText: "Renewals" },
  "Referral Fees": {
    open: (screen) => screen.tapDescription("Refer an existing tenant"),
    readyText: "About Referral Fees"
  },
  Properties: {
    open: (screen) => screen.tapDescription("Properties"),
    readyText: "Search by property name..."
  },
  "Property filters": {
    open: async (screen) => {
      await screen.tapDescription("Properties");
      await screen.waitForText("Search by property name...");
      await screen.tapAtScreenRatio(...brokerPropertyFiltersIcon);
    },
    readyText: "Filter Properties"
  }
};

const openTenantProfileSection = (section: string) => async (screen: RentSavvyAppScreen) => {
  await screen.tapDescription("Profile");
  await screen.waitForText("Account");
  await screen.tapDescriptionStartingWith(`${section},`);
};

const tenantScreens: Record<string, AppScreenRoute> = {
  // "My Home" with one Rent Plan, "My Homes" with several.
  Home: { open: async () => undefined, readyText: "My Home" },
  Payments: {
    open: (screen) => screen.tapDescription("Payments"),
    readyText: "Manage payment methods"
  },
  "Manage payment methods": {
    open: async (screen) => {
      await screen.tapDescription("Payments");
      await screen.tapDescriptionStartingWith("Manage payment methods");
    },
    readyText: "My Cards"
  },
  Profile: { open: (screen) => screen.tapDescription("Profile"), readyText: "Account" },
  "Personal Details": {
    open: openTenantProfileSection("Personal Details"),
    readyText: "Personal details"
  },
  "Basic Details": { open: openTenantProfileSection("Basic Details"), readyText: "Basic details" },
  "Employment Details": {
    open: openTenantProfileSection("Employment Details"),
    readyText: "Employment details"
  },
  "Payment Methods": { open: openTenantProfileSection("Payment Methods"), readyText: "My Banks" },
  "Select Your Rent Plan": {
    open: (screen) => screen.tapDescriptionStartingWith("view more"),
    readyText: "Select Your Rent Plan"
  },
  "My Applications": {
    open: async (screen) => {
      const viewApplication = screen.byText("View Application");
      await viewApplication.waitForDisplayed({ timeout: 20_000 });
      await viewApplication.click();
    },
    readyText: "Track application"
  }
};

export const appScreens: Record<RentSavvyApp, Record<string, AppScreenRoute>> = {
  broker: brokerScreens,
  tenant: tenantScreens
};

export const appHomeReadyText: Record<RentSavvyApp, string> = {
  broker: brokerScreens.Home.readyText,
  tenant: tenantScreens.Home.readyText
};
