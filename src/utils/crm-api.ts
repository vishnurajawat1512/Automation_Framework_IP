import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { environment } from "../config/environment";

export type CrmRole = keyof typeof environment.crm.users;

export interface CrmSession {
  accessToken: string;
  franchiseeId: string;
  userId: string;
  // Milliseconds since the epoch, from the token's exp claim.
  expiresAt: number;
}

// The CRM allows 10 sign-ins per account every 15 minutes, so a session is signed in once and
// reused (in memory, and on disk across runs) until shortly before its token expires.
const sessionFile = path.resolve(process.cwd(), "test-results/.crm-sessions.json");
const reuseMargin = 10 * 60_000;
const sessions = new Map<CrmRole, CrmSession>();

function tokenClaims(token: string): { exp: number; userId?: string; franchiseeId?: string } {
  return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
}

function readCachedSessions(): Partial<Record<CrmRole, CrmSession>> {
  try {
    return JSON.parse(readFileSync(sessionFile, "utf8"));
  } catch {
    return {};
  }
}

export async function crmSession(role: CrmRole): Promise<CrmSession> {
  const fresh = (session?: CrmSession) => session && session.expiresAt - reuseMargin > Date.now();
  const inMemory = sessions.get(role);
  if (fresh(inMemory)) {
    return inMemory!;
  }
  const cached = readCachedSessions();
  if (fresh(cached[role])) {
    sessions.set(role, cached[role]!);
    return cached[role]!;
  }

  const { email, password } = environment.crm.users[role];
  if (!email || !password) {
    throw new Error(`Set the CRM ${role} email and password in .env to run CRM scenarios.`);
  }
  const response = await fetch(new URL("/api/auth/login", environment.crm.apiUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const body = (await response.json().catch(() => ({}))) as { accessToken?: string; franchiseeId?: string; requires2FA?: boolean };
  if (response.status === 429) {
    throw new Error(`The CRM sign-in limit for ${role} is reached; it resets at ${response.headers.get("x-ratelimit-reset")}.`);
  }
  if (body.requires2FA) {
    throw new Error(`The CRM ${role} account has 2FA enabled; the suites need an account without it.`);
  }
  if (!response.ok || !body.accessToken) {
    throw new Error(`CRM sign-in for ${role} failed with HTTP ${response.status}.`);
  }
  const claims = tokenClaims(body.accessToken);
  const session: CrmSession = {
    accessToken: body.accessToken,
    franchiseeId: body.franchiseeId ?? claims.franchiseeId ?? "",
    userId: claims.userId ?? "",
    expiresAt: claims.exp * 1000
  };
  sessions.set(role, session);
  mkdirSync(path.dirname(sessionFile), { recursive: true });
  writeFileSync(sessionFile, JSON.stringify({ ...readCachedSessions(), [role]: session }, null, 1));
  return session;
}

export interface GraphqlResult<T> {
  data?: T;
  errors?: Array<{ message: string; extensions?: Record<string, unknown> }>;
}

// Requests are scoped to a franchisee by the x-franchisee-id header, as the web app sends them.
export async function crmGraphql<T>(
  session: CrmSession,
  query: string,
  variables: Record<string, unknown>,
  franchiseeId = session.franchiseeId
): Promise<GraphqlResult<T>> {
  const response = await fetch(new URL("/graphql", environment.crm.apiUrl), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${session.accessToken}`,
      "x-franchisee-id": franchiseeId
    },
    body: JSON.stringify({ query, variables })
  });
  return (await response.json()) as GraphqlResult<T>;
}

export async function crmData<T>(session: CrmSession, query: string, variables: Record<string, unknown>): Promise<T> {
  const result = await crmGraphql<T>(session, query, variables);
  if (result.errors?.length || !result.data) {
    throw new Error(`CRM API error: ${result.errors?.map((error) => error.message).join("; ") ?? "no data"}`);
  }
  return result.data;
}

// Queries below use the same fields as the web app's own operations.

export interface CrmJob {
  jobId: string;
  jobNumber: number;
  techId: string | null;
  jobStatus: string;
  description: string;
  timezone: string;
  client: { clientId: string; firstName: string; lastName: string; email: string; phone: { phoneNumber: string; phoneCode: string } };
  address: {
    addressLine: string;
    city: string;
    region: string;
    postalCode: string;
    country: string;
    unit: string | null;
    map: { latitude: number; longitude: number } | null;
  };
  schedule: { startTime: string; endTime: string; isScheduled: boolean; isAllDay: boolean };
  jobType: { name: string } | null;
  jobSource: { name: string } | null;
  serviceArea: { serviceAreaId: string; name: string } | null;
  serviceAreaId: string;
  jobTypeId: string;
  jobSourceId: string;
  tags: Array<{ name: string }>;
}

const jobByNumberQuery = `query GetJobByJobNumber($jobNumber: Int!) {
  getJobByJobNumber(jobNumber: $jobNumber) {
    success message
    job {
      jobId jobNumber techId jobStatus description timezone serviceAreaId jobTypeId jobSourceId
      client { clientId firstName lastName email phone { phoneNumber phoneCode } }
      address { addressLine city region postalCode country unit map { latitude longitude } }
      schedule { startTime endTime isScheduled isAllDay }
      jobType { name } jobSource { name } serviceArea { serviceAreaId name } tags { name }
    }
  }
}`;

export async function jobByNumber(session: CrmSession, jobNumber: number): Promise<CrmJob> {
  const data = await crmData<{ getJobByJobNumber: { success: boolean; message: string; job: CrmJob | null } }>(
    session,
    jobByNumberQuery,
    { jobNumber }
  );
  if (!data.getJobByJobNumber.job) {
    throw new Error(`Job #${jobNumber} was not found: ${data.getJobByJobNumber.message}`);
  }
  return data.getJobByJobNumber.job;
}

export interface CrmTeamMember {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  dailyJobAssignmentCapacity: number | null;
  dailyAssignmentRemaining: number | null;
  serviceAreaIds: string[];
  jobTypeIds: string[];
}

const franchiseeUsersQuery = `query GetFranchiseeUsers($franchiseeId: String!, $search: String, $limit: Int, $capacityAsOf: DateTime) {
  getFranchiseeUsers(franchiseeId: $franchiseeId, search: $search, limit: $limit, capacityAsOf: $capacityAsOf) {
    franchiseeUsers { users {
      userId firstName lastName email status dailyJobAssignmentCapacity dailyAssignmentRemaining serviceAreaIds jobTypeIds
    } }
  }
}`;

export async function teamMemberByEmail(session: CrmSession, email: string, capacityAsOf?: Date): Promise<CrmTeamMember | undefined> {
  const data = await crmData<{ getFranchiseeUsers: { franchiseeUsers: { users: CrmTeamMember[] } } }>(
    session,
    franchiseeUsersQuery,
    { franchiseeId: session.franchiseeId, search: email, limit: 10, capacityAsOf: capacityAsOf?.toISOString() }
  );
  return data.getFranchiseeUsers.franchiseeUsers.users.find((user) => user.email === email);
}

export interface CapacityDay {
  dayStart: string;
  capacity: number | null;
  used: number;
  remaining: number | null;
}

const capacityForecastQuery = `query GetTechnicianDailyCapacityForecast($franchiseeId: ID!, $techId: String!, $days: Int) {
  getTechnicianDailyCapacityForecast(franchiseeId: $franchiseeId, techId: $techId, days: $days) {
    success message timeZone days { dayStart dayEnd capacity used remaining }
  }
}`;

export async function capacityForecast(session: CrmSession, techId: string, days = 7): Promise<CapacityDay[]> {
  const data = await crmData<{ getTechnicianDailyCapacityForecast: { days: CapacityDay[] } }>(
    session,
    capacityForecastQuery,
    { franchiseeId: session.franchiseeId, techId, days }
  );
  return data.getTechnicianDailyCapacityForecast.days;
}

export const createJobMutation = `mutation CreateJob($input: CreateJobInput!) {
  createJob(input: $input) { success message job { jobId jobNumber } }
}`;

export const updateJobMutation = `mutation UpdateJob($jobId: String!, $input: UpdateJobInput!) {
  updateJob(jobId: $jobId, input: $input) { success message job { jobId } changedFields }
}`;
