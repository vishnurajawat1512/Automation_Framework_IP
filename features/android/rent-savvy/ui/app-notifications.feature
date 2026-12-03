@android @rent-savvy-app @rent-savvy-app-ui @rent-savvy-app-notifications
Feature: Rent Savvy app notifications
  As a tenant or broker
  I want to see my notifications and control which ones I receive
  So that I don't miss updates on my Rent Plans

  # Push notifications sent during the broker-to-tenant journey are checked in the E2E feature
  # (rent-savvy-app-e2e.feature) at each checkpoint.

  @tenant-app
  Scenario: The tenant home bell opens the notifications
    Given I am signed in to the Rent Savvy "tenant" app
    When I tap the notification bell in the tenant app
    Then the tenant app should open the notifications screen

  @tenant-app
  Scenario Outline: The tenant profile opens the <setting> settings
    Given I am signed in to the Rent Savvy "tenant" app
    And I open the "tenant" app "Profile" screen
    When I open the tenant profile setting "<setting>"
    Then the tenant app should leave the profile for the "<setting>" screen

    Examples:
      | setting           |
      | Notifications     |
      | Payment Reminders |

  @broker-app
  Scenario: The broker profile has every notification switched on
    Given I am signed in to the Rent Savvy "broker" app
    And I open the "broker" app "Profile" screen
    Then the app screen should show after scrolling:
      | Notifications       |
      | Renewal Reminders   |
      | Application Updates |
      | Payments            |
    And the app notification switches should be on:
      | Renewal Reminders   |
      | Application Updates |
      | Payments            |
