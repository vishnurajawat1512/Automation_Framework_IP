# Rent Savvy Android app notes

Hard-won facts about the broker (`com.broker.rentsavvy.dev`) and tenant (`com.tenant.rentsavvy.dev`)
React Native apps. Measured on a 1080x2400 emulator.

## Locating elements

- No resource ids. Use visible `text`, `content-desc` (accessibility label) or EditText `hint`.
  Helpers in `src/app/pages/rent-savvy-app-screen.ts`: `byText`, `byDescription`,
  `byDescriptionStartingWith`, `byDescriptionContaining`, `byHint`.
- Labels often end in icon-font glyphs (private-use characters); `normalizeAppText` strips them.
  Rows such as tenant profile menu items need `descriptionStartsWith("<label>,")`.
- Ticked custom checkboxes change their content-desc to `", <label>"`; `isOptionChecked` and
  `ensureOptionChecked` rely on this.
- Buttons whose text is also a screen title ("Add Property") must be tapped by exact content-desc.
- Broker header icons (profile, analytics, property filters) are unlabelled; they are tapped by
  screen ratio in `rent-savvy-app-navigation.ts`.
- UiAutomator only reports on-screen nodes. Scroll before reading: `scrollToText`,
  `scrollIntoView(selector)` (falls back to swiping), `scrollLabelToUpperHalf` when a field sits
  behind the sticky footer.

## Dropdowns (`src/app/components/app-dropdown.component.ts`)

- Option lists have **no accessibility nodes**. Options are tapped by position relative to the
  field (found from its label TextView), and every selection is verified against the field's
  content-desc afterwards.
- Searchable lists (bank, area, job title, employer, etc.): `search(option, searchText)` types into
  the search box and taps the first result; it re-measures the field after the keyboard opens.
- Plain lists: `select(option, positions)` with `optionsBelow(options, firstOffset, rowHeight)`
  (tenant: 86/128, broker emirates: 78/112) or explicit `{ edge: "top", offset }` maps for lists
  that open above the field (TIN reason, multiple citizenships, reference relation).
- Lists open upwards when there is no room below; lists expected below first drag their field
  into the upper part of the screen. A tap straight after a scroll can be swallowed, so `openList`
  checks the chevron glyph (U+F0143 = open) and retries.
- To map a new dropdown: open it with `explore-app.ts`, screenshot, convert screenshot y to device
  pixels, and measure offsets from the field's bottom (below) or top (above).

## Sessions

- Every scenario signs in through the login form (`RentSavvyAppSessionComponent.signIn` logs out
  first if already signed in). An After hook in `src/support/hooks.ts` logs out of every app the
  scenario used (Profile → Logout → confirm Logout); if that fails it clears the app's data.
- Tenant home reads "My Home" with one Rent Plan and "My Homes" with several; with one plan the
  only "view more" belongs to Savvy Benefits.
- The selected Rent Plan survives relaunches; `selectRentPlan` uses the home card or the
  "Select Your Rent Plan" list.

## Uploads

- `uploadSalaryCertificate` pushes the PDF to `/sdcard/Download`, sends a media-scan broadcast,
  and picks it from the picker's Recent list.

## Sandbox behaviour

- RNPL order after submission: the broker uploads the tenancy agreement (Pipeline → Application
  Details → Upload Agreement), then the tenant sees terms → offer → onboarding fee. The rent plan
  start date must be at least today + 7 days (the provider needs time to process). The date wheel
  opens on that earliest date; the E2E asserts it does and that dragging the day back one row
  can't highlight an earlier date (`setRentPlanStartDate` returns both readings). After upload
  the broker card reads "Awaiting Tenant Action" and the tenant card "Your rent plan is scheduled
  to start on …". After the fee the tenant returns to the offer page to sign the agreement; the
  broker then nudges the landlord, who counter-signs.
- The pipeline's Initiated list has 100+ cards; `BrokerAppTenancyAgreementPage` searches by
  property name (search-by dropdown: Tenant Name / Property Name / Tenant Email, no accessibility
  nodes; Property Name is 163px below the selector; the hint changes to "Search by property name...").
- Applications can disappear from both apps (deleted or cleaned up on the backend); search the
  pipeline by property name across all tabs before assuming a test bug.

- After submission the tenant portal shows "Getting your next step ready" until the sandbox
  assesses the application; this has taken from seconds to over an hour. That is why the E2E is
  split into submit and continue phases.
- After a tenant reset, profile data (account type, reference relation, employment) is empty;
  the E2E fills it from `E2E_*` settings (see `src/config/environment.ts`).
- Offer → Accept opens "Onboarding Fee Payment". The `payments/charge-token` call has returned
  HTTP 200 with `"status": "FAILED"` for the saved card **1111 while the app showed no error;
  `payOnboardingFee` treats staying on the payment screen as a failure.
- The dev builds include a network inspector (floating blue icon, bottom right) that shows
  request/response bodies; useful for diagnosing silent failures. It also shows session tokens:
  never copy them out.

## Keeping long runs stable

- Restart Appium (`npm run appium:start`) before a long E2E run if it has been up for hours; a
  long-lived server accumulates broken sessions and starts dropping connections (`UND_ERR_CLOSED`).
  Force-stopping `io.appium.uiautomator2.server` and `.server.test` with adb clears a stuck device side.
- Keep the Mac awake for the whole run (e.g. `caffeinate -i npm run test:android:rent-savvy-e2e`).
  Once, probably after the Mac slept, an app request hung for over two hours and the home screen
  stayed on its loading logo.
- Only one Appium session can drive the emulator. Don't run `explore-app.ts` (or Appium
  Inspector) while a suite is running: the new session terminates the test's session.

## Tenant build 1.0.0 (9) changes (Nov 2026)

- A new plan's home card first asks to connect the salary account (Lean "Connect Bank"); the E2E
  taps Connect → Skip For Now → Skip For Now and verifies the bank manually on the Bank step
  (`skipConnectingSalaryAccount`). Continue then reopens an application at the step it was left on.
- Reference relation is a searchable list; reference mobile hint is "Enter reference mobile".
- In some search lists (employer industry) a tap on the result is ignored while the keyboard is
  open, so `AppDropdownComponent.search` hides the keyboard before tapping the result.
- Approved card: "Congratulations! ... Please review the offer." with **Review** (was View Offer);
  the offer screen is titled "Rent plan offer". "Why is my first payment higher?" only appears when
  the first payment is above the monthly one; otherwise the info icon beside "First payment" opens a
  sheet. Accept opens "Accept this offer" with a key facts consent and **Proceed To Pay**.
- Liabilities subtext: "Declare any finance and installments or credit card limits".
- The tenant bell, Profile → Notifications and Payment Reminders did nothing in this build
  (`@rent-savvy-app-notifications` fails until they are built).
- Push notifications are read from the emulator with `adb dumpsys notification`
  (`src/utils/android-notifications.ts`); E2E checkpoints record them and assert at the end.
- After the tenant account is reset on the backend, a kept-signed-in tenant app keeps showing the
  old data until it signs out and in again; saved banks and cards are gone too.
- The broker account is shared with other testers: once another tenant's offer is accepted on a
  property it becomes Reserved and our tenant's application on it disappears. Pipeline cards are
  matched by property name and tenant email so the E2E never acts on someone else's application.
- `E2E_LANDLORD_PHONE` is not in `.env`; pass it on the command line for the continue phase.
- Offer maths (checked by "the Rent Plan offer calculations should be correct"): plan amount =
  agreed rent − rent paid upfront; profit = annuity interest at the shown rate over the plan tenure
  (11 months, reducing balance); monthly payment = bank instalment + a share of the facilitation fee;
  first payment = rent paid upfront + the rest of the fee share. "View repayment schedule" opens a
  "Rent plan in 12 payments" sheet: Before move in (due on the move-in date), then the 5th of each
  month from the offer's start date; the last payment absorbs the rounding. Read repeated amounts
  with `orderedTexts()` (visibleTexts drops duplicates).
- Submission success now reads "This should take few hours." with Back To Home.

## Signing and activation (broker + tenant builds of 2 Dec 2026, `@rent-savvy-app-e2e-activate`)

- Build changes: broker phone field label is "+971, Phone Number"; preset discounts 3% / 5%
  (Recommended) / 7% / Custom (Custom still shows "X off (Y%)"); upload dialog button "Got it".
  Tenant: "Requested finance amount"; "You're almost done !" button "Continue"; key facts consent
  "…and ruya's key facts statement."; fee screen "Secure card payment SavvyPay™"; the default saved
  card is preselected (text "**** 1111"). After the fee: "Payment Successful !" → Okay → the offer
  (Accepted) with Back To Home, not the home screen.
- Order after the fee (home banner prompt → button): "You can now proceed by signing your tenancy
  agreement." → Sign Agreement; (landlord countersigns); "Set up your monthly rent payments." →
  Review (DDA); "Secure your rent plan." → Review (security cheque); "Sign your approval
  documents." → Review (ids `consent-group-toggle`, `consent-group-row-approval|offer-to-sell|
  service-contract`, Proceed); "Please review the landlord's details carefully." → Verify →
  Correct; "Approve the payment to your landlord." → Review; "Complete your first month's payment
  to activate your rent plan." → Pay by card (card facilitation fee + Lean bank transfer).
- Tenant signing: the "Sign in with UAE PASS"/"Sign with UAE PASS" buttons are unlabelled SVGs
  (clickable ViewGroup with an SvgView child). Login opens UAE PASS (Login Request Alert → Confirm →
  PIN). Then "Authentication Successful" → Sign with UAE PASS → UAE PASS web form in a WebView:
  `serverSignatureConsentForm-visibleCurrentPw`, `-authorizeButton`, `-denyButton`. Type the
  password key by key; never hide the keyboard (Back closes the form). A form closed this way
  leaves Sign unresponsive until the agreement is reopened from home.
- UAE PASS PIN boxes: 4 EditTexts that ignore typed text; focus each and send one key code. A
  wrong PIN just clears the boxes with no message, so stop after one failure (lockout risk).
- Broker: after the tenant signs, Application Details (reopen if stale) shows Notify → "Notify
  landlord" with the link `rent-savvy-tenant.octopi-labs.com/esign/owner?token=…`.
- Landlord web page: Sign Agreement → email code (`#otp`, dialog's Verify is the last "Verify"
  button) → details unmask → Sign Agreement → IBAN dialog ("Enter IBAN", Confirm) → Agreement
  Documents → Sign in with UAE PASS → `#username`, `#basicPasswordForm-submitButton` → a 2-digit
  code to pick in the UAE PASS app (first time: a 5-page intro, Next…OK) → PIN → Authentication
  Successful → Sign with UAE PASS → same signing form ids → /esign/status "successfully signed".
- Lean first payment: the "Confirm your deposit" sheet has no nodes (Confirm at ~[540,2052]); then
  "Select an account" lists Lean Mockbank accounts (Buttons by text) → "Confirm and pay".
- Secrets (PIN, signing password, landlord OTP/IBAN) are passed on the command line, never stored.
