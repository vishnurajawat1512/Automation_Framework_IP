# Rent Savvy tenant app page map

Inspected on the tenant site while signed in. This map records routes, UI structure, and selectors only; it deliberately excludes account, tenancy, payment, and other personal values. Tests should assert headings, labels, and page state—not hard-code tenant-specific data.

Prefer the stable IDs, accessible roles/names, route paths, and element attributes below over absolute XPath. Absolute XPath is included where the login and payments controls were inspected; it is structurally brittle and should be a fallback.

## Public authentication pages

### Sign in — `/login`

| Element | Preferred selector | Absolute XPath |
| --- | --- | --- |
| Login form | `#tenantLoginForm` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]` |
| Email | `#username` (`input[name="username"]`) | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]/div[1]/div[1]/div[1]/input[1]` |
| Password | `#password` (`input[name="password"]`) | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]/div[1]/div[1]/div[2]/div[2]/input[1]` |
| Remember me | `#rememberMe` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]/div[1]/div[1]/div[3]/div[1]/label[1]/input[1]` |
| Submit | `#tenantLoginForm button[type="submit"]` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]/div[1]/div[2]/button[1]` |
| Forgot password | `a[href="/forgot-password"]` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]/div[1]/div[1]/div[3]/a[1]` |
| Create account | `a[href="/register"]` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]/div[1]/div[2]/div[1]/span[1]/a[1]` |
| UAE PASS | `getByRole("button", { name: "Sign in with UAE PASS" })` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/form[1]/div[3]/button[1]` |

The UAE PASS button did not expose a stable ID. Prefer its accessible name.

### Forgot password — `/forgot-password`

| Element | Preferred selector | Absolute XPath |
| --- | --- | --- |
| Email | `input[name="username"]` | `/html[1]/body[1]/div[1]/section[1]/section[2]/div[1]/div[2]/div[1]/form[1]/table[1]/tbody[1]/tr[1]/td[1]/input[1]` |
| Send reset link | `getByRole("button", { name: "Send Reset Link" })` | `/html[1]/body[1]/div[1]/section[1]/section[2]/div[1]/div[2]/div[1]/form[1]/table[1]/tbody[1]/tr[2]/td[1]/button[1]` |
| Back to sign in | `a[href="/login"]` | `/html[1]/body[1]/div[1]/section[1]/section[1]/a[1]` |
| Create account | `a[href="/register"]` | `/html[1]/body[1]/div[1]/section[1]/section[1]/div[1]/p[1]/a[1]` |

### Registration — `/register`

| Element | Preferred selector | Absolute XPath |
| --- | --- | --- |
| Form | `#tenantSignUpForm` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[2]/form[1]` |
| First name | `input[name="firstName"]` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[2]/form[1]/table[1]/tbody[1]/tr[1]/td[1]/input[1]` |
| Last name | `input[name="lastName"]` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[2]/form[1]/table[1]/tbody[1]/tr[1]/td[2]/input[1]` |
| Email | `input[name="email"]` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[2]/form[1]/table[1]/tbody[1]/tr[3]/td[1]/input[1]` |
| Phone | `#phoneNo` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[2]/form[1]/table[1]/tbody[1]/tr[5]/td[2]/input[1]` |
| Sign up | `getByRole("button", { name: "Sign up", exact: true })` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[3]/div[1]/button[1]` |
| Account login | `a[href="/login"]` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[3]/div[3]/p[1]/span[1]/a[1]` |
| UAE PASS | `getByRole("button", { name: "Sign up with UAE PASS" })` | `/html[1]/body[1]/div[1]/section[1]/div[1]/div[2]/div[1]/div[1]/div[3]/div[7]/button[1]` |

## Signed-in tenant pages

The main navigation is opened with `getByRole("button", { name: "Open menu" })`. Its links are stable route selectors:

| Page | Route / selector |
| --- | --- |
| Dashboard | `/te-dashboard`, `aside nav a[href="/te-dashboard"]` |
| Payments | `/te-payments`, `aside nav a[href="/te-payments"]` |
| Profile | `/profile`, `aside nav a[href="/profile"]` |

### Dashboard — `/te-dashboard`

| Element | Preferred selector |
| --- | --- |
| Page heading | `getByRole("heading", { name: "Dashboard" })` |
| Active rent plan section | `getByRole("heading", { name: "Active Rent Plan" })` |
| Masked amount toggle | `button[title="Show amount"]` |
| Payments navigation | `getByRole("button", { name: "View Payments" })` |
| Tenancy navigation | `getByRole("button", { name: "View Tenancy" })` |
| Benefits carousel | `getByRole("heading", { name: "Savvy Benefits" })` |
| Benefits navigation | `getByRole("button", { name: "View more" })` |

Benefit-card booking/redemption controls are dynamic and can initiate external or account actions. They are intentionally excluded from read-only navigation scenarios.

### Payments — `/te-payments`

| Element | Preferred selector | Absolute XPath |
| --- | --- | --- |
| Page heading | `getByRole("heading", { name: "Payments" })` | — |
| Details tab | `getByText("Details", { exact: true })` | `/html[1]/body[1]/div[1]/main[1]/section[1]/div[1]/div[2]/div[1]/section[1]/div[2]/div[4]/div[1]/div[1]/div[1]/div[1]` |
| Transactions tab | `getByText("Transactions", { exact: true })` | `/html[1]/body[1]/div[1]/main[1]/section[1]/div[1]/div[2]/div[1]/section[1]/div[2]/div[4]/div[1]/div[1]/div[1]/div[2]` |
| Manage payment methods | `getByRole("button", { name: "Manage payment methods" })` | `/html[1]/body[1]/div[1]/main[1]/section[1]/div[1]/div[2]/div[1]/div[1]/button[1]` |
| Card-payment help | `getByRole("button", { name: "Learn more about card payments" })` | `/html[1]/body[1]/div[1]/main[1]/section[1]/div[1]/div[2]/div[1]/div[1]/button[2]` |
| Pay full amount | `button[title="Pay Full Amount"]` | `/html[1]/body[1]/div[1]/main[1]/section[1]/div[1]/div[2]/div[1]/section[1]/div[2]/div[3]/div[1]/div[1]/button[1]` |

Do not click payment controls in smoke tests; payment submission is a separate, explicitly authorized test flow.

### Rent plan application / tenancy — `/te-my-applications/:applicationId`

The Dashboard’s **View Tenancy** control navigates to the rent plan application details. The application ID is tenant-specific and is represented here as `:applicationId`; do not hard-code the observed ID.

| Element | Preferred selector |
| --- | --- |
| Page heading | `getByRole("heading", { name: "Rent Plan Application" })` |
| Rent plan details | `getByRole("heading", { name: "Rent Plan details" })` |
| View details | `getByRole("button", { name: "View Details" })` |
| Documents tab | `getByRole("tab", { name: "Documents" })` |
| Broker tab | `getByRole("tab", { name: "Your Broker" })` |

The page contains tenancy and contact data. Document viewing and detail expansion were not explored; keep their contents out of test examples and reports.

### Profile — `/profile`

The page heading is `getByRole("heading", { name: "Profile" })`. Profile menu items are custom `role="button"` controls; locate them by accessible name:

| Section | Preferred selector | Observed route |
| --- | --- | --- |
| Personal Details | `getByRole("button", { name: "Personal Details", exact: true })` | `/profile?section=personal` |
| Basic Details | `getByRole("button", { name: "Basic Details", exact: true })` | `/profile?section=basic` |
| Employment Details | `getByRole("button", { name: "Employment Details", exact: true })` | `/profile?section=employment` |
| Payment Methods | `getByRole("button", { name: "Payment Methods", exact: true })` | `/te-payment-methods` |
| Auto Pay | `getByRole("button", { name: "Auto Pay", exact: true })` | `/te-autopay?next=%2Fprofile` |
| Notifications | `getByRole("button", { name: "Notifications", exact: true })` | Preferences dialog on `/profile` |
| Payment Reminders | `getByRole("button", { name: "Payment Reminders", exact: true })` | Preferences dialog on `/profile` |
| English | `getByRole("button", { name: "EN" })` | In-place language change |
| Arabic | `getByRole("button", { name: "عربي" })` | In-place language change |
| About RentSavvy | `getByRole("button", { name: "About RentSavvy" })` | Route change not observed |
| FAQ | `getByRole("button", { name: "FAQ" })` | Route change not observed |
| Contact Us | `getByRole("button", { name: "Contact Us" })` | Route change not observed |

Personal, basic, and employment subsections are read-only detail views with a `getByRole("button", { name: "Back" })` control. Their content contains personal information; assertions should check only section labels and structure. An `Edit` control is present on Personal Details but was not opened.

Notifications and Payment Reminders open an “Edit preferences” dialog. The observed read-only control names are:

- `getByRole("button", { name: "Toggle renewal reminders" })`
- `getByRole("button", { name: "Toggle payment notifications" })`
- `getByRole("button", { name: "Toggle application updates" })`
- `getByRole("button", { name: "Cancel" })` and `getByRole("button", { name: "Save" })`

Toggle/Save actions were not performed. Use Cancel in a read-only test after opening either dialog.

### Payment methods — `/te-payment-methods`

Observed sections: **My Banks** and **My Cards**. The clickable controls are `getByText("Add Bank", { exact: true })` and `getByText("Add Card", { exact: true })`. They may start financial-account setup, so they are not included in smoke tests. The Payments breadcrumb is `a[href="/te-payments"]`.

### Card AutoPay — `/te-autopay?next=%2Fprofile`

Observed heading: **Card AutoPay**. Tabs are `getByRole("tab", { name: "Ongoing" })` and `getByRole("tab", { name: "Archive" })`; the plan card is a button. AutoPay management controls were not changed.

## Test credential handling

Tenant UI scenarios read `TENANT_EMAIL` and `TENANT_PASSWORD` from the local `.env` file. Do not put credentials in feature examples, JSON fixtures, source files, screenshots, logs, or commits. The `.env` file is git-ignored; populate it locally using the placeholders in `.env.example`. Authenticated tenant scenarios suppress automatic screenshots in Allure to avoid storing personal information.

## Coverage limits

This inventory covers the public sign-in, forgot-password, registration, and signed-in pages/sections observed during read-only exploration. The application-detail route was identified, but its details and documents were not opened. Account/payment editing workflows were not exercised. External policy pages and the About/FAQ/Contact destinations were not followed.
