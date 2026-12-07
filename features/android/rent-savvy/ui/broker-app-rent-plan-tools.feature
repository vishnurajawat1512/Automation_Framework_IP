@android @rent-savvy-app @rent-savvy-app-ui @broker-app
Feature: Broker app Rent Plan tools
  As a signed-in broker
  I want to estimate Rent Plans and start new ones
  So that I can quote tenants accurately

  Background:
    Given I am signed in to the Rent Savvy "broker" app

  Scenario: Calculator starts empty with the recommended discount
    When I open the "broker" app "Rent Plan Calculator" screen
    Then the app screen should show:
      | Rent Plan Calculator                                        |
      | Annual Listing Price                                        |
      | Enter the annual listing price to add a discount.           |
      | Single payment discount                                     |
      | 2 %                                                         |
      | 2.5 %                                                       |
      | Recommended                                                 |
      | 3 %                                                         |
      | Custom                                                      |
      | Estimated monthly payment                                   |
      | Enter the annual listing price to see your estimate.        |
      | Want to send this as a rent plan application?               |
    And the app controls should be available:
      | Single payment discount toggle |
      | Send Now                       |

  Scenario Outline: Calculator applies a <discount> single payment discount
    When I open the "broker" app "Rent Plan Calculator" screen
    And I enter an annual listing price of 110000 AED in the calculator
    And I choose the "<discount>" single payment discount
    Then the landlord should receive <landlordReceives> AED
    And the estimated monthly payment should be a valid range recorded as "<discount>"
    And the app screen should not show "Enter the annual listing price to see your estimate."

    Examples:
      | discount | landlordReceives |
      | 2 %      | 107800           |
      | 2.5 %    | 107250           |
      | 3 %      | 106700           |

  Scenario: A bigger discount lowers the tenant's monthly payment
    When I open the "broker" app "Rent Plan Calculator" screen
    And I enter an annual listing price of 110000 AED in the calculator
    And I choose the "2 %" single payment discount
    Then the estimated monthly payment should be a valid range recorded as "2 %"
    When I choose the "3 %" single payment discount
    Then the estimated monthly payment should be a valid range recorded as "3 %"
    And the "3 %" monthly payment should be lower than the "2 %" monthly payment

  Scenario: Switching the discount off raises the monthly payment
    When I open the "broker" app "Rent Plan Calculator" screen
    And I enter an annual listing price of 110000 AED in the calculator
    Then the estimated monthly payment should be a valid range recorded as "recommended"
    When I switch off the single payment discount
    Then the estimated monthly payment should be a valid range recorded as "no discount"
    And the "recommended" monthly payment should be lower than the "no discount" monthly payment

  Scenario: Rent Plan drafts list saved drafts with search
    When I open the "broker" app "Rent Plan drafts" screen
    Then the app screen should show:
      | Rent Plan                |
      | Search by tenant name... |
    And the app controls should be available:
      | Create New |

  Scenario: New Rent Plan starts with the client details form
    When I open the "broker" app "New Rent Plan" screen
    Then the app screen should show:
      | New Rent Plan     |
      | Client details    |
      | Earn at least     |
      | Enter details     |
      | +971              |
      | What happens next? |
    And the app controls should be available:
      | Choose from contacts |
      | Email                |
      | Phone Number         |
      | Full Name            |
      | Next                 |
