# Handover: Rent Savvy QA automation (as of 3 Dec 2026)

Branch `qa/rent-savvy-signing-and-notifications` (commit `395e148` plus this doc). Read `CLAUDE.md`
first (rules for sandbox charges, Jira, `.env` and tag-based runs), then the `rent-savvy-qa` skill
(`.claude/skills/rent-savvy-qa/SKILL.md`). Its `reference/android-app-notes.md` lists every UI quirk found so
far, including the signing/activation locators.

## Where things stand

| Area | State |
| --- | --- |
| Submit (`@rent-savvy-app-e2e-submit`) | Passing (57/57) on the broker and tenant builds of 2 Dec 2026. |
| Continue (`@rent-savvy-app-e2e-continue`) | Journey passes, offer and repayment schedule calculations included. Deep-link checks were reworked after the first run (see below) and not yet re-run. |
| Activate (`@rent-savvy-app-e2e-activate`) | Tenant UAE PASS signing → broker Notify → landlord web countersign → DDA → security cheque → approval documents → landlord details → transfer of funds → first payment → Active. Passed 25/26 on QA5842257 before deep-link and landlord-correction steps were added. |
| Notification deep links | Steps written. On QA6713988 the activate scenario got through "signed the agreement", DDA, security cheque, approval documents and landlord details pushes, but the per-push landing results were lost (Allure keeps no step logs). Results are now also written to `test-results/notification-deep-links.json` and printed as `[deep link] OK/BAD …`. |
| Incorrect landlord details flow | Landlord correction and revised-agreement steps implemented. The tenant confirmed the corrected details; the app now prompts to sign the revised agreement. The update push opened Home instead of the expected landlord details page. The user approved signing, but UAE PASS authorization did not complete: Android showed a system-not-responding dialog before signature confirmation. Do not retry the PIN until the emulator/UAE PASS state is recovered and the user reconfirms the PIN. |
| Agency/KYB | Paused by the user; findings below. |

### Applications on the sandbox (tenant visraj1512@gmail.com, shared broker account)

Progress is tracked in `test-results/rent-savvy-app-applications.json`. That file is git-ignored, so copy it
across or pass `E2E_CONTINUE_UNIT_NUMBER`.

| Unit | Stage | Notes |
| --- | --- | --- |
| QA6713988 | landlord-signed (file) | The tenant flagged the landlord details, the landlord submitted corrected details, the broker uploaded the synthetic revised agreement, and the tenant confirmed the details. The app now asks the tenant to sign the revised agreement; do not sign without explicit approval. |
| QA5842257, QA2270976 | activated | Fully completed (both fees paid). |
| QA1132405, QA1332531, QA1189131 | offer-accepted | Fee not paid; can't be resumed by the continue scenario. |
| QA1519697 | agreement-uploaded | Property was reserved by another tester's tenant; ignore. |

## Next tasks (in order)

1. **Finish the incorrect landlord details flow** (sprint item 22). On QA6713988 the tenant flagged
   the original details; the landlord submitted corrected details using the sandbox OTP **555555**;
   the broker uploaded the synthetic revised tenancy agreement and notified the tenant. The app now
   now has the revised synthetic agreement uploaded and the tenant has confirmed the corrected
   details. The notification "Landlord details and agreement updated" opened Home instead of the
   expected landlord details page; the activation scenario asserts this deep link. The tenant home
   now asks them to sign the revised agreement. The user approved signing, but UAE PASS authorization
   stalled at an Android system-not-responding dialog before signature confirmation. Recover the
   emulator/UAE PASS state and confirm the PIN before any retry. Do not make the first-month payment
   without explicit `E2E_ALLOW_FIRST_PAYMENT=true` approval.
2. **Full notification and deep-link run on a fresh application**: submit → continue (fee) → activate (first
   payment). Every push is checked by
   `the "<app>" app should be notified "<title>" and the notification should open the "<page>" page`
   and reported by `every notification should have opened its page`.
   - Compare titles and bodies with the sheets. Tenant: gid 1859551895; broker: gid 393921349 of
     `1LUOGp9dztQzxqoRzZXSdhssQ6G8sMBgBXPkGywLseyA`. The sheets are public; download them as
     `…/export?format=csv&gid=<gid>`.
   - Rows that need time or special states can't be triggered in one run: 24h/72h reminders, expiry, overdue,
     AutoPay, Ruya decline, nudge, re-upload. List them as not covered or trigger them separately.
3. **Application closed status** (sprint item 23): tenant declines an offer ("Decline Offer Letter" exists in the
   bundle). Check the broker push "{Tenant} declined the offer" → Application, that the application disappears
   from the tenant app, and that it shows under Pipeline → Closed.
4. **Other sprint items testable in the apps:**
   - "Choose from contacts" on the tenant reference field (it's in the bundle).
   - Help and support in the tenant profile: not in the installed build — confirm on the newest APK.
   - Tenant payment flow improvements, and overdue penalty (needs overdue data).
   - The rest of the sprint list is backend or infrastructure work (logs, microservices, RBAC, SIT/UAT handover,
     referral ledger, DBR) — report as not testable from the apps unless the user says otherwise.
5. Before finishing: `npm run typecheck`, `npx eslint src`, a `--dry-run` of the tags, then real runs; report the
   real counts.

## How to run (Android)

1. Start the emulator. The AVD is `Medium_Phone_API_37.0` and has the apps:
   `~/Library/Android/sdk/emulator/emulator -avd Medium_Phone_API_37.0`.
   It crashed once mid-run; if adb shows no device, restart it.
2. Start Appium with `npm run appium:start`; set `ANDROID_HOME`/`JAVA_HOME` as in the README.
3. Install APKs with `npm run apps:install` (from `~/Downloads/rentSavvy`). UAE PASS staging
   (`ae.uaepass.mainapp.stg`, `Stage UAE PASS.apk`) must be installed and signed in on the emulator.
4. Run by tag. **Always add `--format allure-cucumberjs/reporter`** if you pass any `--format`, because extra
   formats replace the configured ones and Allure results are then lost:

```sh
E2E_TENANT_NAME="vishnu jeevan" E2E_CONTINUE_UNIT_NUMBER=QA6713988 \
E2E_LANDLORD_EMAIL=visraj1512@gmail.com E2E_LANDLORD_PHONE=585198248 E2E_PAYMENT_CARD_LAST_FOUR=1111 \
UAE_PASS_PIN=<ask user> UAE_PASS_SIGNING_PASSWORD=<ask user> E2E_LANDLORD_EMAIL_OTP=5555 \
E2E_LANDLORD_IBAN=<ask user> HEADLESS=false \
npx cucumber-js --tags "@android and @rent-savvy-app-e2e-activate" \
  --format summary --format allure-cucumberjs/reporter
```

**Settings and opt-ins:**
- Charges are opt-in per run: `E2E_ALLOW_ONBOARDING_PAYMENT=true` (AED 300) and `E2E_ALLOW_FIRST_PAYMENT=true`
  (first month by card plus Lean bank transfer). Confirm with the user before paying.
- `E2E_DEEP_LINK_WAIT_MS` (default 240000) sets how long a deep-link step waits for its push. Lower it when
  resuming a run whose pushes already arrived.
- `E2E_CONTINUE_UNIT_NUMBER` picks the application to continue or activate.

Secrets (UAE PASS PIN and signing password, landlord IBAN, super admin and agency passwords) are **never** stored
in files. Ask the user and pass them on the command line. Don't edit `.env`.
The landlord-correction E2E uses the local-only `E2E_CORRECTED_LANDLORD_NAME` and
`E2E_CORRECTED_LANDLORD_IBAN` settings; do not copy their values into source, reports, or handover notes.

## Gotchas learned the hard way

- **Force-stopping an app deletes its notifications.** Deep-link steps press Home, then tap the push in the shade.
  Tapping a notification group can clear the whole group.
- **Returning `"skipped"` from a Cucumber step skips the rest of the scenario.** Resume guards log and return
  instead. Payment opt-ins still return `"skipped"`, so put checks that must run before them, or record them in
  `journeyFindings` / `deepLinkChecks` and assert at the end.
- **UAE PASS PIN boxes** take one key code per focused box. A wrong PIN clears silently, so stop after one failure
  (lockout risk).
- **Signing forms:**
  - The web form needs the password typed key by key (`pressSequentially` / `driver.keys`).
  - In the app's WebView, never hide the keyboard: Back closes the form, and Sign then stays dead until the
    agreement is reopened from home.
- **UAE PASS web login number:** it's the `data-after-content` attribute of `.passcode-card`, not text.
- **Broker pipeline:**
  - Keeps the last search ("Proper..") and status filter; tap "All, n" after searching.
  - Application Details can be stale; reopen until Notify / "Notify Again" shows.
- **The shared broker account is used by other testers.** Match cards and pushes by tenant email or name, and
  never act on their records.
- **Yopmail inboxes are behind a Cloudflare CAPTCHA.** Don't try to bypass it; ask the user for an inbox they
  can read.

## Findings to report (not filed in Jira — file only when the user asks)

**Deep links and notifications**
- With the app in the background, two pushes didn't open the sheet's page:
  - Tenant "New Rent Plan Application" opened Home instead of Application details ("My Applications").
  - Broker "{Tenant} submitted the application." stayed on the current screen instead of Upload agreement.
- Tenant "Landlord details and agreement updated" opened Home instead of Landlord Details on QA6713988.
- Tenant push title is "New Rent Plan Application" against "New rent plan application" in the sheet; the body has
  a trailing space.
- Typo in the tenant "Offer accepted" push: "sign you tenancy agreement".
- No broker push when an offer is accepted (the sheet marks that row "Remove", so expected).
- "Your application has been approved" didn't arrive within 4 minutes in one run.

**Tenant app**
- After the onboarding fee the app opens the offer (Accepted, "Back To Home") instead of Home, against sprint
  change "redirect to home".
- The fee success text says "Your broker will upload your Tenancy Agreement shortly" even though it was already
  uploaded.
- The tenant's "My Applications" tracker shows "Application initiated – Complete your application." and
  "Application submitted –" without a date after submission.
- Tenant signing shows the raw XML signing response behind the "Verifying your signature..." spinner.
- First-month card fee (631.73) doesn't match the first-payment fee share (1,637.55) in the offer breakdown
  validated earlier; needs checking against the same application's offer.

**Web pages**
- The landlord's documents view prints the tenant's signature stamp over the agreement text.
- UAE PASS web login "Back to Home" after an error led to "500 – Cannot read properties of null (reading 'getItem')".

**Agency and brokers (paused)**
- Super admin (`/sa-dashboard`) created QA Agency 12021517 (RS-PA-QA104, yopmail, unused) and QA Agency 12021548
  (RS-PA-QA105, moonveilstudios3@gmail.com).
- The agency dashboard is usable before bank details are added ✓.
- Bank details ask for Beneficiary name + IBAN; the user expected name + email.
- Brokers RS-PB-QA105001 (moonveilstudios3+broker1202@gmail.com) and RS-PB-QA105002 (moonveil.studios3@gmail.com)
  stay "Pending":
  - Login says "Invalid Credentials" with the emailed default password.
  - Forgot password says "User with that email does not exist".
  - A third broker (+broker1203) may have been created by an interrupted call; not checked.
- The agency broker row's only action is "Delete Broker"; it was cancelled, and nothing was deleted.

## Key files

- Steps:
  - `src/steps/android/rent-savvy-app-e2e.steps.ts` — submit and continue.
  - `rent-savvy-app-activation.steps.ts` — signing and activation.
  - `rent-savvy-app-notifications.steps.ts` — push checkpoints and deep links.
- Pages:
  - `src/app/pages/tenant-app-rent-plan-activation.page.ts`
  - `uae-pass-app.page.ts`
  - `broker-app-tenancy-agreement.page.ts` — upload, Notify landlord.
  - `src/ui/pages/landlord-countersign.page.ts` — landlord web.
- Feature: `features/android/rent-savvy/rent-savvy-app-e2e.feature` — submit, continue, activate.
- Config: `src/config/environment.ts` (`rentSavvyE2e.uaePass`, `landlord.emailOtp/iban`, `allowFirstPayment`,
  `tenantName`); keys listed blank in `.env.example`.
