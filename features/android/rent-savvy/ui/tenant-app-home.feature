@android @rent-savvy-app @rent-savvy-app-ui @tenant-app
Feature: Tenant app home screen
  As a signed-in tenant
  I want my homes, applications and benefits on one screen
  So that I can continue my Rent Plan

  Background:
    Given I am signed in to the Rent Savvy "tenant" app

  Scenario: Home screen shows homes, the current plan and benefits
    Then the app screen should show a label starting with "My Home"
    And the app screen should show:
      | Estimate monthly payment  |
      | View Application          |
    And the app screen should show after scrolling:
      | Savvy Benefits                    |
      | Explore your neighbourhood perks  |
      | Redeem Now                        |
      | *Terms & Conditions apply         |
    And the app controls should be available:
      | view more |
      | Home      |
      | Payments  |
      | Profile   |

  Scenario: View more lists every Rent Plan assigned to the tenant
    When I open the "tenant" app "Select Your Rent Plan" screen
    Then the app screen should show:
      | Select Your Rent Plan |
      | Al Barsha             |
      | In Progress           |

  Scenario: View Application tracks the application and shows the broker
    When I open the "tenant" app "My Applications" screen
    Then the app screen should show:
      | My Applications        |
      | Track application      |
      | Application initiated  |
    And the app screen should show after scrolling:
      | Application submitted     |
      | Terms and conditions      |
      | Rent plan offer           |
      | Sign tenancy agreement    |
      | Review rent plan documents |
      | Tenancy activation        |
      | Payment information       |
      | Agreed annual rent        |
      | Estimated monthly payment |
      | Additional information    |
      | Broker                    |
      | BROKER NAME               |
      | BROKER EMAIL              |
      | BROKER MOBILE             |
      | AGENCY                    |
