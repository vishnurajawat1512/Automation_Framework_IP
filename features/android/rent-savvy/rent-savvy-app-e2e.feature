@android @rent-savvy-app @rent-savvy-app-e2e @sandbox
Feature: Broker-to-tenant Rent Plan on the Android apps
  As a QA engineer
  I want a broker to send Rent Plans and the tenant to apply for them in the Android apps
  So that the mobile journey is verified through the onboarding fee payment

  # Real sandbox actions: creates properties and Rent Plans, submits applications, and accepts
  # their terms and offers. Paying the AED 300 onboarding fee also needs E2E_ALLOW_ONBOARDING_PAYMENT=true.
  # The sandbox assesses a submission asynchronously, so both applications are submitted first and
  # saved to test-results/rent-savvy-app-applications.json; the continuation scenarios then pick the
  # oldest one still waiting, which gives each submission time to be assessed. They can also be
  # rerun on their own later with @rent-savvy-app-e2e-continue.

  @rent-savvy-app-e2e-submit
  Scenario Outline: Broker sends Rent Plan <application> and the tenant submits the application
    Given the Rent Savvy broker-to-tenant sandbox is explicitly configured
    And I note the device notifications already shown
    And I am signed in to the Rent Savvy "broker" app
    When I start a new Rent Plan in the broker app
    Then the broker app should show the Rent Plan client details form
    When I enter the configured tenant as the Rent Plan client
    Then the client details should be filled in for the configured tenant
    When I continue to the Rent Plan property details
    And I add a new "<propertyType>" property named "<buildingName>" with <bedrooms> bedrooms in "<area>", "<emirate>" at <annualRent> AED in the broker app
    Then the broker app property form should show the entered details
    When I save the property in the broker app
    Then the broker app should offer to add a property photo
    When I continue without a property photo in the broker app
    Then the new property should be selected for the Rent Plan
    When I continue to the Rent Plan payment details
    Then the Rent Plan summary should show the configured tenant and property
    When I agree a custom rent with a <discountPercent> percent discount
    Then the estimated monthly payment should be shown
    When I send the Rent Plan to the tenant from the broker app
    Then the broker app should confirm the Rent Plan was sent to the tenant
    Then the "tenant" app should be notified "New rent plan application" and the notification should open the "Application details" page

    Given I am signed in to the Rent Savvy "tenant" app
    When I open the newly assigned Rent Plan in the tenant app
    # UI components sheet: every changed screen is checked against its text baseline
    # (test-data/rent-savvy/ui-baselines; E2E_UI_BASELINE=record rewrites them).
    Then the tenant "Application preview" screen should match its UI baseline
    When I continue the Rent Plan application in the tenant app
    Then the tenant app should show the property details for the agreed rent
    And the tenant "RNPL property step" screen should match its UI baseline
    When I continue to the bank details in the tenant app
    Then the tenant "RNPL bank step" screen should match its UI baseline
    And I enter the configured bank and reference details in the tenant app
    Then the tenant app bank details should match the configured fixtures
    When I verify the bank account in the tenant app
    Then the tenant app should show the bank account as verified
    When I continue to the employment details in the tenant app
    Then the app screen should show after scrolling:
      | Employment Details       |
      | Employment Status *      |
      | Job title / designation * |
      | Monthly income *         |
      | Employer name *          |
      | Work email *             |
    When I complete the employment details in the tenant app
    And I continue to the monthly expenses in the tenant app
    Then the app screen should show:
      | Monthly Expenses |
      | Food expenses *  |
      | House rent *     |
    # New tenant build: the liabilities subtext reads "finance and installments" instead of "loan/EMI".
    And the app screen should show after scrolling:
      | Declare any finance and installments or credit card limits |
    And no app text on the screen should contain "loan/emi" after scrolling
    When I accept the expenses declaration and submit in the tenant app
    Then the app screen should show "You're almost done !"
    When I dismiss the expenses confirmation in the tenant app
    And I complete the configured tax declaration in the tenant app
    Then the tenant app tax declaration should match the configured fixtures
    When I continue to the document upload in the tenant app
    And I upload the sandbox salary certificate in the tenant app
    Then the uploaded salary certificate should be listed in the tenant app
    When I continue to the upload confirmation in the tenant app
    Then the app screen should show:
      | Confirm Upload                                                                        |
      | If these documents are uploaded then you cannot reupload them. Please check before uploading. |
    When I confirm the uploaded documents in the tenant app
    Then the app screen should show:
      | Consent To Below Terms |
    And the tenant "Additional information consents" screen should match its UI baseline
    When I accept the application consents in the tenant app
    And I submit the application in the tenant app
    Then the app screen should show:
      | Application Submitted Successfully |
      | This should take few hours.        |
      | Track Application                  |
      | Back To Home                       |
    When I track the application in the tenant app
    Then the tenant app tracker should show the submitted application
    And the submitted application is saved for the post-submission journey
    And the "broker" app should be notified "{tenant} submitted the application." and the notification should open the "Upload agreement" page
    And every screen should match its UI baseline
    And every notification should have opened its page
    And the Rent Savvy apps should have notified about every checkpoint

    Examples:
      | application | propertyType | buildingName                   | bedrooms | area      | emirate | annualRent | discountPercent |
      | 1           | Apartment    | kpi avenue 3rd al asan.        | 3        | Al Barsha | Dubai   | 110000     | 5               |
      | 2           | Apartment    | cat salara 5th al bazar        | 2        | Al Barsha | Dubai   | 95000      | 5               |
      | 3           | Apartment    | tim avenue 3rd al asan.        | 1        | Al Barsha | Dubai   | 80000      | 5               |

  @rent-savvy-app-e2e-continue
  Scenario Outline: Tenant continues submitted application <application> through the onboarding fee
    Given the Rent Savvy broker-to-tenant sandbox is explicitly configured
    And the oldest submitted Rent Plan application is waiting to be continued
    And I note the device notifications already shown
    And I am signed in to the Rent Savvy "broker" app
    When I upload the tenancy agreement for the submitted application in the broker app
    # Each push is tapped from the shade while its step is still pending; the page it should open is
    # the "Opens (deep link)" column of the notification sheets.
    Then the "tenant" app should be notified "Application received" and the notification should open the "Application details" page
    And the "tenant" app should be notified "Your application has been approved" and the notification should open the "Terms and conditions" page
    And I am signed in to the Rent Savvy "tenant" app
    When I select the submitted Rent Plan in the tenant app
    And I accept the Rent Plan terms once the sandbox has assessed the application
    Then the "tenant" app should be notified "Your rent plan offer is ready" and the notification should open the "Offer details" page
    And I open the approved Rent Plan offer in the tenant app
    Then the tenant "Rent plan offer" screen should match its UI baseline
    And the tenant app offer should show the onboarding payment details
    And the Rent Plan offer calculations should be correct
    And the repayment schedule should match the Rent Plan offer
    When I open the first payment explanation on the Rent Plan offer
    Then the tenant app should explain the first payment
    When I accept the Rent Plan offer in the tenant app
    Then the tenant app should show the onboarding fee payment
    And the tenant "Onboarding fee payment" screen should match its UI baseline
    # The broker's "accepted the offer" push was removed this sprint.
    # Paying is opt-in (E2E_ALLOW_ONBOARDING_PAYMENT=true); otherwise these steps report as skipped.
    When I select the saved payment card in the tenant app
    And I pay the onboarding fee in the tenant app
    # New tenant build: after the offer is accepted and paid for, the app returns to the home screen.
    Then the tenant app should return to the home screen after the onboarding fee
    And the "tenant" app should be notified "Offer accepted" and the notification should open the "Application details" page
    # Checked last, so a missing push, wrong page or changed text is reported without stopping the journey.
    And every screen should match its UI baseline
    And every notification should have opened its page
    And the Rent Savvy apps should have notified about every checkpoint
    And the journey should have no other findings

    Examples:
      | application |
      | 1           |
      | 2           |
      | 3           |

  # Signing and activation, resumed from the oldest application whose onboarding fee is paid
  # (E2E_CONTINUE_UNIT_NUMBER picks one). Needs UAE PASS staging signed in on the emulator and
  # UAE_PASS_PIN, UAE_PASS_SIGNING_PASSWORD, E2E_LANDLORD_EMAIL_OTP and E2E_LANDLORD_IBAN. The same
  # UAE PASS account signs as the tenant (in the app) and as the landlord (on the web page).
  # The first month's payment is opt-in (E2E_ALLOW_FIRST_PAYMENT=true); otherwise those steps skip.
  @rent-savvy-app-e2e-activate
  Scenario: Tenant and landlord sign the tenancy agreement with UAE PASS and the rent plan is activated
    Given the Rent Savvy broker-to-tenant sandbox is explicitly configured
    And UAE PASS signing is configured
    And the oldest Rent Plan application with a paid onboarding fee is waiting to be signed
    And I note the device notifications already shown
    And I am signed in to the Rent Savvy "tenant" app
    Then the tenant "Tenancy agreement" screen opened with "Sign Agreement" from the home banner "You can now proceed by signing your tenancy agreement." should match its UI baseline
    When I sign the tenancy agreement with UAE PASS in the tenant app
    Then the tenant app should be waiting for the landlord to countersign
    # Each push is tapped from the shade while its step is still pending; the page it should open is
    # the "Opens (deep link)" column of the notification sheets.
    And the "broker" app should be notified "{tenant} signed the agreement" and the notification should open the "Application" page
    And I am signed in to the Rent Savvy "broker" app
    And I notify the landlord to countersign from the broker app
    Then the broker app should show the landlord countersigning link
    When the landlord verifies their email on the countersigning page
    And the landlord signs the tenancy agreement with UAE PASS
    Then the countersigning page should confirm the agreement is signed
    And the "tenant" app should be notified "DDA setup requested" and the notification should open the "DDA setup" page
    And I am signed in to the Rent Savvy "tenant" app
    And the tenant application details during "DDA" should match the UI baseline
    And the tenant "Direct Debit Authority" screen opened with "Review" from the home banner "Set up your monthly rent payments." should match its UI baseline
    When I accept the Direct Debit Authority in the tenant app
    Then the "tenant" app should be notified "Review security cheque" and the notification should open the "Security cheque" page
    And the tenant "Security cheque" screen opened with "Review" from the home banner "Secure your rent plan." should match its UI baseline
    When I accept the security cheque in the tenant app
    Then the "tenant" app should be notified "Sign approval documents" and the notification should open the "Approval documents" page
    And the tenant "Approval documents" screen opened with "Review" from the home banner "Sign your approval documents." should match its UI baseline
    When I sign the approval documents in the tenant app
    Then the "tenant" app should be notified "Check your landlord's details" and the notification should open the "Landlord verification" page
    And the tenant app should show the landlord details for the agreement
    When I confirm the landlord details in the tenant app
    Then the "tenant" app should be notified "Review transfer of funds to landlord" and the notification should open the "Transfer of funds to landlord" page
    And the tenant "Transfer of funds to landlord" screen opened with "Review" from the home banner "Approve the payment to your landlord." should match its UI baseline
    When I accept the transfer of funds to the landlord in the tenant app
    Then the "tenant" app should be notified "Your first payment is due" and the notification should open the "Pay first payment" page
    And the tenant app should show the first month's payment split
    And the tenant "First month payment" screen should match its UI baseline
    When I pay the first month in the tenant app
    Then the tenant app should show the rent plan as active
    And the "tenant" app should be notified "Your rent plan is active" and the notification should open the "Home" page
    And the "broker" app should be notified "{tenant}'s rent plan is active" and the notification should open the "Application, earnings" page
    And every screen should match its UI baseline
    And every notification should have opened its page
    And the journey should have no other findings

  # Incorrect landlord details (sprint item 22), kept apart from the activation journey: the tenant
  # flags the details, the broker requests an update, the landlord corrects them on the web
  # (code 555555) and the broker uploads a revised agreement. Needs E2E_CORRECTED_LANDLORD_NAME and
  # E2E_CORRECTED_LANDLORD_IBAN, and an application at the landlord details step.
  @rent-savvy-app-e2e-landlord-correction
  Scenario: Tenant flags the landlord details as incorrect and the broker has them corrected
    Given the Rent Savvy broker-to-tenant sandbox is explicitly configured
    And UAE PASS signing is configured
    And corrected landlord details are configured for the sandbox
    And the oldest Rent Plan application with a paid onboarding fee is waiting to be signed
    And I note the device notifications already shown
    And I am signed in to the Rent Savvy "tenant" app
    And the tenant app should show the landlord details for the agreement
    # The broker requests a correction, the landlord updates the details on the web, then the broker
    # uploads a revised agreement for the tenant to verify.
    When the tenant flags the landlord details as incorrect in the tenant app
    Then the "broker" app should be notified "{tenant} flagged the landlord details" and the notification should open the "Correct landlord details" page
    When I ask the broker to request an update to the flagged landlord details
    And the landlord re-verifies the corrected details on the web
    When I upload the updated tenancy agreement and notify the tenant from the broker app
    Then the "tenant" app should be notified "Landlord details and agreement updated" and the notification should open the "Updated landlord details" page
    And the tenant app should show the corrected landlord details for the agreement
    And every notification should have opened its page
