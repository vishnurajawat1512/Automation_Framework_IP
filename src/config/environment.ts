import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

function positiveNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive number, received "${value}".`);
  }
  return parsed;
}

export const environment = {
  tenantBaseUrl: process.env.TENANT_BASE_URL ?? "https://rent-savvy-tenant.octopi-labs.com",
  brokerBaseUrl: process.env.BROKER_BASE_URL ?? "https://rent-savy.octopi-labs.com",
  headless: process.env.HEADLESS !== "false",
  rentSavvySandbox: process.env.RENT_SAVVY_SANDBOX === "true",
  rentSavvyE2e: {
    allowSubmissions: process.env.E2E_ALLOW_SANDBOX_SUBMISSIONS === "true",
    acceptDeclarations: process.env.E2E_ACCEPT_SANDBOX_DECLARATIONS === "true",
    acceptTerms: process.env.E2E_ACCEPT_SANDBOX_TERMS === "true",
    offerLetterPdfPath:
      process.env.E2E_OFFER_LETTER_PDF_PATH ??
      path.resolve(process.cwd(), "test-data/rent-savvy/documents/sandbox-offer-letter.pdf"),
    salaryCertificatePdfPath:
      process.env.E2E_SALARY_CERTIFICATE_PDF_PATH ??
      path.resolve(
        process.cwd(),
        "test-data/rent-savvy/documents/sandbox-salary-certificate.pdf"
      ),
    propertyAddress: process.env.E2E_PROPERTY_ADDRESS,
    propertyStreetName: process.env.E2E_PROPERTY_STREET_NAME,
    propertyLandmark: process.env.E2E_PROPERTY_LANDMARK,
    propertyImagePath: process.env.BROKER_PROPERTY_IMAGE_PATH,
    bankName: process.env.E2E_BANK_NAME,
    // The Android app picks the bank from a fixed list, unlike the web form's free text.
    appBankName: process.env.E2E_APP_BANK_NAME || "Emirates Islamic Bank P.J.S.C.",
    bankIban: process.env.E2E_BANK_IBAN,
    bankAccountType: process.env.E2E_BANK_ACCOUNT_TYPE,
    referenceName: process.env.E2E_REFERENCE_NAME,
    referencePhone: process.env.E2E_REFERENCE_PHONE,
    referenceRelation: process.env.E2E_REFERENCE_RELATION,
    taxResidentOutsideUae: process.env.E2E_TAX_RESIDENT_OUTSIDE_UAE,
    hasTin: process.env.E2E_HAS_TIN,
    noTinReason: process.env.E2E_NO_TIN_REASON,
    hasMultipleCitizenships: process.env.E2E_HAS_MULTIPLE_CITIZENSHIPS,
    // How long the tenant refreshes the home card waiting for the next step (terms, offer).
    approvalTimeoutMs: positiveNumber(process.env.E2E_APPROVAL_TIMEOUT_MS, 60_000),
    continueUnitNumber: process.env.E2E_CONTINUE_UNIT_NUMBER || undefined,
    // The tenant's name as the broker's notifications show it, e.g. "vishnu jeevan".
    tenantName: process.env.E2E_TENANT_NAME || undefined,
    // The broker's tenancy agreement releases the offer; its start date must be at least 7 days ahead.
    tenancyAgreementPdfPath:
      process.env.E2E_TENANCY_AGREEMENT_PDF_PATH ||
      path.resolve(process.cwd(), "test-data/rent-savvy/documents/sandbox-tenancy-agreement.pdf"),
    agreementStartDays: positiveNumber(process.env.E2E_AGREEMENT_START_DAYS, 7),
    landlord: {
      firstName: process.env.E2E_LANDLORD_FIRST_NAME || "QA Sandbox",
      lastName: process.env.E2E_LANDLORD_LAST_NAME || "Landlord",
      // A plus alias of the tenant's address, so counter-sign emails reach the tenant's inbox.
      email: process.env.E2E_LANDLORD_EMAIL || process.env.TENANT_EMAIL?.replace("@", "+landlord@"),
      phone: process.env.E2E_LANDLORD_PHONE,
      // The countersigning page emails the landlord a 4-digit code; the sandbox accepts a fixed one.
      emailOtp: process.env.E2E_LANDLORD_EMAIL_OTP,
      // Payout account the landlord enters before signing; the year's rent is sent to it.
      iban: process.env.E2E_LANDLORD_IBAN
    },
    correctedLandlord: {
      name: process.env.E2E_CORRECTED_LANDLORD_NAME,
      iban: process.env.E2E_CORRECTED_LANDLORD_IBAN
    },
    // UAE PASS staging app (ae.uaepass.mainapp.stg) signed in on the emulator. Both parties sign
    // with this account: the PIN approves login requests, the signing password authorises signatures.
    uaePass: {
      appPackage: process.env.UAE_PASS_APP_PACKAGE || "ae.uaepass.mainapp.stg",
      login: process.env.UAE_PASS_LOGIN || process.env.E2E_LANDLORD_EMAIL || process.env.TENANT_EMAIL,
      pin: process.env.UAE_PASS_PIN,
      signingPassword: process.env.UAE_PASS_SIGNING_PASSWORD
    },
    // Used when the tenant has no saved employment details; every dropdown value must exist in the app.
    employment: {
      jobTitle: process.env.E2E_EMPLOYMENT_JOB_TITLE || "Manager",
      employerName: process.env.E2E_EMPLOYER_NAME || "UAE UNIVERSITY",
      employerRegisteredIn: process.env.E2E_EMPLOYER_REGISTERED_IN || "Dubai",
      employerType: process.env.E2E_EMPLOYER_TYPE || "Government",
      professionalCategory: process.env.E2E_PROFESSIONAL_CATEGORY || "Chief Executive Officer",
      employerIndustry: process.env.E2E_EMPLOYER_INDUSTRY || "Education",
      salaryPayDay: process.env.E2E_SALARY_PAY_DAY || "5",
      city: process.env.E2E_EMPLOYMENT_CITY || "Dubai",
      workAddress: process.env.E2E_WORK_ADDRESS || "Sandbox QA work address",
      poBox: process.env.E2E_WORK_PO_BOX || "12345",
      workEmail: process.env.E2E_WORK_EMAIL || process.env.TENANT_EMAIL
    },
    // Paying the onboarding fee is a real sandbox charge, so it is a separate opt-in.
    allowOnboardingPayment: process.env.E2E_ALLOW_ONBOARDING_PAYMENT === "true",
    paymentCardLastFour: process.env.E2E_PAYMENT_CARD_LAST_FOUR || "4242",
    // The first month's payment (card fee + Lean bank transfer) activates the rent plan; also opt-in.
    allowFirstPayment: process.env.E2E_ALLOW_FIRST_PAYMENT === "true",
    leanAccount: process.env.E2E_LEAN_ACCOUNT || "Current Account"
  },
  tenantEmail: process.env.TENANT_EMAIL,
  tenantPassword: process.env.TENANT_PASSWORD,
  brokerEmail: process.env.BROKER_EMAIL,
  brokerPassword: process.env.BROKER_PASSWORD,
  apiBaseUrl: process.env.API_BASE_URL ?? "https://jsonplaceholder.typicode.com",
  apiTimeoutMs: positiveNumber(process.env.API_TIMEOUT_MS, 15_000),
  appiumServerUrl: process.env.APPIUM_SERVER_URL ?? "http://127.0.0.1:4723",
  androidAppPath: process.env.ANDROID_APP_PATH,
  androidAppPackage: process.env.ANDROID_APP_PACKAGE ?? "io.appium.android.apis",
  androidAppActivity: process.env.ANDROID_APP_ACTIVITY ?? ".ApiDemos",
  androidDeviceName: process.env.ANDROID_DEVICE_NAME ?? "Android Emulator",
  // Keep both apps signed in between scenarios and switch between them instead of signing in
  // and out each time. Set RENT_SAVVY_KEEP_SIGNED_IN=false to sign in and out per scenario.
  keepAppsSignedIn: process.env.RENT_SAVVY_KEEP_SIGNED_IN !== "false",
  rentSavvyApps: {
    broker: {
      appPackage: process.env.BROKER_APP_PACKAGE ?? "com.broker.rentsavvy.dev",
      appActivity: process.env.BROKER_APP_ACTIVITY ?? "com.broker.rentsavvy.MainActivity"
    },
    tenant: {
      appPackage: process.env.TENANT_APP_PACKAGE ?? "com.tenant.rentsavvy.dev",
      appActivity: process.env.TENANT_APP_ACTIVITY ?? "com.tenant.rentsavvy.MainActivity"
    }
  },
  androidPlatformVersion: process.env.ANDROID_PLATFORM_VERSION,
  // SND CRM staging. Never point these at production: the CRM suites create jobs and team members.
  crm: {
    baseUrl: process.env.CRM_BASE_URL ?? "https://du637s0v9io5w.cloudfront.net",
    apiUrl: process.env.CRM_API_URL ?? "https://d249rp18q64v08.cloudfront.net",
    users: {
      superAdmin: { email: process.env.CRM_SUPER_ADMIN_EMAIL, password: process.env.CRM_SUPER_ADMIN_PASSWORD },
      admin: { email: process.env.CRM_ADMIN_EMAIL, password: process.env.CRM_ADMIN_PASSWORD },
      dispatchManager: {
        email: process.env.CRM_DISPATCH_MANAGER_EMAIL,
        password: process.env.CRM_DISPATCH_MANAGER_PASSWORD
      }
    },
    // Fixtures for the job scheduling suite; the service area must contain the postal code.
    jobs: {
      serviceArea: process.env.CRM_JOB_SERVICE_AREA || "Seattle, WA",
      address: process.env.CRM_JOB_ADDRESS || "1301 2nd Ave",
      addressSuggestion: process.env.CRM_JOB_ADDRESS_SUGGESTION || "Seattle, WA, USA",
      postalCode: process.env.CRM_JOB_POSTAL_CODE || "98101",
      jobType: process.env.CRM_JOB_TYPE || "Garage Repair",
      otherJobType: process.env.CRM_JOB_OTHER_TYPE || "Locksmith",
      jobSource: process.env.CRM_JOB_SOURCE || "Hockey"
    }
  }
};
