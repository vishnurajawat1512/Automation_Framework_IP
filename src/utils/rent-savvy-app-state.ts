import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BrokerAppProperty } from "../app/pages/broker-app-rent-plan.page";

// Progress of an application submitted by the Android E2E. The sandbox assesses submissions
// asynchronously, so the journey resumes from this file in a later scenario or run.
export const applicationStages = [
  "submitted",
  "agreement-uploaded",
  "terms-accepted",
  "offer-accepted",
  "fee-paid",
  "tenant-signed",
  "landlord-signed",
  "activated"
] as const;
export type ApplicationStage = (typeof applicationStages)[number];

export interface SubmittedAppApplication {
  property: BrokerAppProperty;
  agreedRent: number;
  requestedPlanAmount: number;
  submittedAt: string;
  updatedAt: string;
  stage: ApplicationStage;
}

const stateFile = path.resolve(process.cwd(), "test-results/rent-savvy-app-applications.json");

export async function readSubmittedApplications(): Promise<SubmittedAppApplication[]> {
  try {
    return JSON.parse(await readFile(stateFile, "utf8")) as SubmittedAppApplication[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeSubmittedApplications(applications: SubmittedAppApplication[]): Promise<void> {
  await mkdir(path.dirname(stateFile), { recursive: true });
  await writeFile(stateFile, `${JSON.stringify(applications, null, 2)}\n`);
}

export async function saveSubmittedApplication(
  application: Omit<SubmittedAppApplication, "submittedAt" | "updatedAt" | "stage">
): Promise<void> {
  const now = new Date().toISOString();
  const applications = await readSubmittedApplications();
  applications.push({ ...application, submittedAt: now, updatedAt: now, stage: "submitted" });
  await writeSubmittedApplications(applications);
}

export async function recordApplicationStage(unitNumber: string, stage: ApplicationStage): Promise<void> {
  const applications = await readSubmittedApplications();
  const application = applications.find((entry) => entry.property.unitNumber === unitNumber);
  if (!application) {
    throw new Error(`No saved application for unit ${unitNumber} in ${stateFile}.`);
  }
  application.stage = stage;
  application.updatedAt = new Date().toISOString();
  await writeSubmittedApplications(applications);
}

export function hasReachedStage(application: SubmittedAppApplication, stage: ApplicationStage): boolean {
  return applicationStages.indexOf(application.stage) >= applicationStages.indexOf(stage);
}

// Once the offer is accepted the offer screen is gone, so only earlier stages can be resumed.
// unitNumber picks one saved application instead of the oldest.
export async function oldestApplicationAwaitingContinuation(unitNumber?: string): Promise<SubmittedAppApplication> {
  const pending = (await readSubmittedApplications())
    .filter((entry) => !hasReachedStage(entry, "offer-accepted"))
    .filter((entry) => !unitNumber || entry.property.unitNumber === unitNumber)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  if (!pending.length) {
    throw new Error(
      `No submitted application is waiting in ${stateFile}; run the @rent-savvy-app-e2e-submit scenarios first.`
    );
  }
  return pending[0];
}

// After the onboarding fee the tenancy agreement is signed and the rent plan activated; any stage
// from the fee up to activation can be resumed. unitNumber picks one saved application.
export async function oldestApplicationAwaitingActivation(unitNumber?: string): Promise<SubmittedAppApplication> {
  const pending = (await readSubmittedApplications())
    .filter((entry) => hasReachedStage(entry, "fee-paid") && !hasReachedStage(entry, "activated"))
    .filter((entry) => !unitNumber || entry.property.unitNumber === unitNumber)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  if (!pending.length) {
    throw new Error(
      `No application with a paid onboarding fee is waiting in ${stateFile}; run @rent-savvy-app-e2e-continue with E2E_ALLOW_ONBOARDING_PAYMENT=true first.`
    );
  }
  return pending[0];
}
