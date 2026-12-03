@ui @sandbox
Feature: Broker-to-tenant Rent Plan sandbox workflow
  As a QA engineer
  I want to create a sandbox property and complete its tenant application through document review
  So that the broker-to-tenant Rent Plan journey is verified end to end

  @rent-savvy-e2e
  Scenario Outline: Create a property and review the tenant application documents
    Given the Rent Savvy broker-to-tenant sandbox is explicitly configured
    And I open the broker sign-in page
    When I sign in with the configured broker account
    Then the broker dashboard should be displayed
    When I open the broker add-property form
    Then the add-property form should be displayed
    When I enter the property details for "<propertyName>" with type "<propertyType>", rent "<annualRent>" AED and "<bedrooms>" bedrooms
    Then the property form should show the configured property details
    When I save the property
    Then the property image confirmation should be displayed
    When I continue without the property image
    Then the property saved confirmation should be displayed
    When I dismiss the property saved confirmation
    Then the new property should be listed for the broker
    When I open the broker Rent Plan creation form
    Then the Rent Plan tenant-selection form should be displayed
    When I select the configured tenant and continue
    Then the Rent Plan property-selection form should be displayed
    When I select the newly created property and continue
    Then the Rent Plan terms form should be displayed
    When I select the custom Rent Plan discount "<discountPercent>" percent
    Then the custom agreed-rent field should be displayed
    And I enter the agreed Rent Plan rent
    Then the Rent Plan summary should match the configured discount
    When I send the Rent Plan to the tenant
    Then the broker should confirm the Rent Plan was sent
    When I sign in as the configured tenant
    Then the tenant dashboard should be displayed
    When I select the newly assigned Rent Plan
    Then the assigned Rent Plan details should be displayed
    When I continue the tenant application
    Then the tenant application details page should be displayed
    When I continue from the tenant application details
    Then the bank details page should be displayed
    When I enter the configured bank and reference details
    Then the bank details should match the configured sandbox fixtures
    When I verify the configured bank account
    Then the bank details should be verified
    When I continue from the verified bank details
    Then the employment details page should be displayed
    When I continue from the employment details
    Then the monthly expenses page should be displayed
    When I accept the expenses declaration and submit expenses
    Then the expenses confirmation should be displayed
    When I dismiss the expenses confirmation
    Then the tax declaration page should be displayed
    When I complete the configured tax declaration
    Then the configured tax declarations should be selected
    When I submit the tax declaration and continue
    Then the document upload page should be displayed
    When I upload the configured sandbox salary certificate
    Then the salary certificate should be ready to continue
    When I continue to review the uploaded salary certificate
    Then the uploaded documents confirmation should be displayed
    When I confirm the uploaded documents
    Then the application consent page should be displayed
    When I accept the required application declarations
    Then the application declaration should be accepted
    When I submit the tenant application
    Then the application submission confirmation should display "Application Submitted Successfully"
    When I track the submitted application
    Then the application tracker should show the submitted status
    When I open the terms review
    Then the terms review page should be displayed
    When I open the generated application documents for review
    Then the generated application documents should be displayed

    Examples:
      | propertyName               | propertyType | annualRent | bedrooms | discountPercent |
      | QA E2E Rent Savvy Property  | Apartment    | 110000     | 3        | 5               |

  @rent-savvy-fixture
  Scenario: Validate the synthetic sandbox employment document fixtures
    Given the sandbox PDF fixtures are valid and clearly synthetic
    Then both sandbox PDF fixtures should be available
