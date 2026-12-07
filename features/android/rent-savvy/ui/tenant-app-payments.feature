@android @rent-savvy-app @rent-savvy-app-ui @tenant-app
Feature: Tenant app payments
  As a signed-in tenant
  I want to see my Rent Plan payments and payment methods
  So that I know how my rent will be paid

  Background:
    Given I am signed in to the Rent Savvy "tenant" app

  Scenario: Payments shows the Rent Plan and secure payment details
    When I open the "tenant" app "Payments" screen
    Then the app screen should show:
      | Payments                                  |
      | Al Barsha                                 |
      | In Progress                               |
      | Manage payment methods                    |
      | Secure card payment Powered by SavvyPay™  |
    And the app controls should be available:
      | Manage payment methods |

  Scenario: Manage payment methods lists banks and cards
    When I open the "tenant" app "Manage payment methods" screen
    Then the app screen should show:
      | Payment Methods |
      | My Banks        |
      | No fee          |
      | Add New Bank    |
      | My Cards        |
      | Add New Card    |
