# Rent Savvy broker app page map

Inspected on the broker site while signed in. This map records routes, page structure, and selectors, not broker/tenant names, contact details, commission values, property addresses, or application records.

Prefer accessible roles/names and stable route/attribute selectors. Avoid assertions against account- or customer-specific content.

## Broker sign-in — `/login`

Site: `https://rent-savy.octopi-labs.com`

| Element | Preferred selector |
| --- | --- |
| Email | `input[name="username"]` |
| Password | `input[name="password"]` |
| Sign in | `button[type="submit"]` |
| Forgot password | `a[href="/forgot-password"]` |
| Keep me signed in | `#rememberMe` |

Successful broker sign-in navigates to `/ab-dashboard`.

### Broker forgot password — `/forgot-password`

| Element | Preferred selector |
| --- | --- |
| Email | `#username` (`input[name="username"]`) |
| Send reset link | `getByRole("button", { name: "Send Reset Link" })` |
| Back to sign in | `a[href="/login"]` |

## Main broker navigation

| Page | Route | Navigation selector |
| --- | --- | --- |
| Dashboard | `/ab-dashboard` | `a[title="Dashboard"]` |
| Pipeline | `/ab-rnpl?pageNo=0&pageSize=10` | `a[title="Pipeline"]` |
| Properties | `/ab-properties?pageNo=0&pageSize=12` | `a[title="Properties"]` |
| Earnings | `/ab-earnings` | `a[title="Earnings"]` |
| Profile | `/profile` | `a[title="Profile"]` |

Shared top-level controls include `getByRole("button", { name: "Open rent plan calculator" })` and the Logout button. Calculator and logout actions are not part of navigation smoke tests.

## Dashboard — `/ab-dashboard`

| Element | Preferred selector |
| --- | --- |
| Dashboard heading | `getByRole("heading", { name: "Overview of your Dashboard" })` |
| Key performance indicators | `getByRole("heading", { name: "Key performance indicators" })` |
| Earnings chart | `getByRole("heading", { name: "Earnings" })` |
| Earnings detail action | `getByRole("button", { name: "View details" })` |
| Active applications KPI | `getByRole("button", { name: "Active application" })` |
| Pending commission KPI | `getByRole("button", { name: "Pending commission" })` |
| Renewals KPI | `getByRole("button", { name: "Renewals (90D)" })` |

The dashboard also offers **Send a Rent Plan**, **Get Paid**, and a rent-plan calculator. These may start account or financial workflows and are not activated during read-only mapping.

## Pipeline — `/ab-rnpl?pageNo=0&pageSize=10`

| Element | Preferred selector |
| --- | --- |
| Page heading | `getByRole("heading", { name: "Pipeline" })` |
| Applications section | `getByRole("heading", { name: "Rent plan applications" })` |
| Tenant search | `getByRole("textbox", { name: "Search by tenant name" })` |
| Tenant-name filter | `getByRole("button", { name: "Tenant Name" })` |
| Emirates / area / page-size filters | `getByRole("combobox").nth(index)` (prefer labels if added) |
| Date range | `#dri-trigger` |
| Reset filters | `button[title="Reset"]` |
| Draft applications | `a[href="/ab-rnpl/drafts"]` |
| Create application | `a[href="/ab-rnpl/create"]` |

### Draft applications — `/ab-rnpl/drafts`

Observed heading: **Draft applications**.

| Element | Preferred selector |
| --- | --- |
| Draft search | `getByRole("textbox", { name: "Search by tenant name" })` |
| Pipeline link | `a[href^="/ab-rnpl?pageNo="]` |
| Create application | `a[href^="/ab-rnpl/create"]` |
| Draft record | `article` |
| Record edit / discard | Buttons named **Edit** / **Discard** |

Draft records contain customer data. Do not copy their values to reports, fixtures, logs, or assertions. Edit/discard controls are state-changing and were not used.

### Create rent plan — `/ab-rnpl/create`

This is a three-step **Tenant → Property → Review** wizard. Only the initial step was inspected; no fields were populated and Next was not clicked.

| Element | Preferred selector |
| --- | --- |
| Page title | `getByRole("heading", { name: "Rent Plan" })` |
| Current step heading | `getByRole("heading", { name: "Tenant details" })` |
| Existing tenant lookup | `getByRole("textbox", { name: "Search by email" })` |
| Tenant email | `input[placeholder="tenant@example.com"]` |
| Tenant phone | `input[placeholder="5XXXXXXXX"]` |
| Tenant full name | `input[placeholder="Enter full name."]` |
| Cancel | `getByRole("button", { name: "Cancel" })` |
| Continue | `getByRole("button", { name: "Next" })` |

Creating or advancing an application was not part of read-only exploration. Treat the wizard as a state-changing flow; use dedicated test tenants and explicitly approved test data for future end-to-end coverage.

## Properties — `/ab-properties?pageNo=0&pageSize=12`

| Element | Preferred selector |
| --- | --- |
| Page heading | `getByRole("heading", { name: "Properties" })` |
| Saved properties section | `getByRole("heading", { name: "Saved Properties" })` |
| Unit search | `getByRole("textbox", { name: "Search by unit number" })` |
| Date range | `#dri-trigger` |
| Reset filters | `button[title="Reset"]` |
| Add property | `a[href="/ab-properties/add"]` |

### Add Property — `/ab-properties/add`

Only the blank form and its labels were inspected. No property was saved.

| Element | Preferred selector |
| --- | --- |
| Page title | `getByRole("heading", { name: "Add Property" })` |
| Community name | `input[name="buildingCommunityName"]` |
| Unit number | `input[name="unitNumber"]` |
| Annual listing price | `input[name="listingPrice"]` |
| Property type | Buttons **Apartment** / **Villa/Town house** |
| Bedroom count | Buttons **S**, **1** through **5**, **6+** |
| Property images | `#pictureList` |
| Emirate / area | Combobox controls |
| Additional details | `getByRole("button", { name: /Additional details/ })` |
| Cancel | `getByRole("button", { name: "Cancel" })` |
| Save | `getByRole("button", { name: "Save Property" })` |

## Earnings — `/ab-earnings`

| Element | Preferred selector |
| --- | --- |
| Page heading | `getByRole("heading", { name: "Earnings" }).first()` |
| Recent payments | `getByRole("heading", { name: "Recent payments" })` |
| Payment table | Locate by the **Tenant**, **Property**, **Commission**, **Status**, **Dates**, and **Actions** column headers |
| View all | `getByRole("button", { name: "View All" })` |

Rows contain sensitive tenant contacts and financial values. Tests should assert headings/column headers and avoid capturing or logging row contents.

## Broker profile — `/profile`

| Element | Preferred selector |
| --- | --- |
| Page heading | `getByRole("heading", { name: "Profile" })` |
| Profile details section | `getByRole("heading", { name: "Profile details" })` |
| Edit profile | `getByRole("button", { name: "Edit Profile" })` |

Profile details include contact information; do not assert specific field values. Edit and profile-picture controls were not activated.

## Test credential handling

Broker scenarios load `BROKER_EMAIL` and `BROKER_PASSWORD` from local `.env`. The credential values are intentionally blank in `.env.example` and must never be embedded in features, fixtures, logs, screenshots, source code, or commits. Authenticated tenant/broker scenarios suppress automatic failure screenshots because they can contain tenant and financial information; Allure still records scenario results and failure details.
