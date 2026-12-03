@android @rent-savvy-app @rent-savvy-app-ui @broker-app
Feature: Broker app pipeline
  As a signed-in broker
  I want to browse my Rent Plan applications by stage
  So that I can follow up with tenants

  Background:
    Given I am signed in to the Rent Savvy "broker" app

  Scenario: Pipeline shows the application stages and filters
    When I open the "broker" app "Pipeline" screen
    Then the app screen should show:
      | Pipeline                 |
      | Search by tenant name... |
      | In progress              |
      | Active                   |
      | Renewals                 |
      | Closed                   |
      | All                      |
      | Initiated                |
      | Approved                 |
    And the app controls should be available:
      | In progress |
      | Active      |
      | Renewals    |
      | Closed      |
      | All,        |
      | Initiated,  |
      | Approved,   |
      | Home        |
      | Pipeline    |
      | Properties  |

  Scenario: Active applications on the home screen opens the pipeline
    When I open the "broker" app "Active applications" screen
    Then the app screen should show:
      | Pipeline    |
      | In progress |
      | Initiated   |

  Scenario: Renewals due on the home screen opens the renewals stage
    When I open the "broker" app "Renewals" screen
    Then the app screen should show:
      | Pipeline |
      | Renewals |
      | Closed   |

  Scenario: Active stage lists Rent Plans with their expiry
    When I open the "broker" app "Pipeline" screen
    And I tap "Active" in the app
    Then the app screen should show a label starting with "Rent plan expires on:"

  Scenario: Closed stage lists deactivated applications
    When I open the "broker" app "Pipeline" screen
    And I tap "Closed" in the app
    Then the app screen should show "Deactivated"

  Scenario: Application details show the tenant, rent and history
    When I open the "broker" app "Pipeline" screen
    And I open the first app list item for the configured "tenant" account
    Then the app screen should show:
      | Application Details   |
      | Basic details         |
      | Agreed annual rent    |
      | Monthly payment       |
    And the app screen should show after scrolling:
      | Application history   |
      | Initiated             |
      | In progress           |
      | Approved              |
      | Offer accepted        |
      | Pre-activation        |
      | Active rent plan      |
