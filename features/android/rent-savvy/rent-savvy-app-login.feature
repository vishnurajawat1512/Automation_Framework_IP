@android @rent-savvy-app
Feature: Rent Savvy Android app sign-in
  As a QA engineer
  I want to sign in to the installed broker and tenant apps
  So that the broker-to-tenant journey can be automated on Android

  Scenario Outline: Sign in to a Rent Savvy app
    Given the Rent Savvy "<app>" app is launched signed out
    When I sign in to the "<app>" app with the configured account
    Then the "<app>" app home screen should be displayed

    Examples:
      | app    |
      | broker |
      | tenant |

  Scenario: Switch from the broker app to the tenant app in one device session
    Given the Rent Savvy "broker" app is launched signed out
    When I sign in to the "broker" app with the configured account
    Then the "broker" app home screen should be displayed
    Given the Rent Savvy "tenant" app is launched signed out
    When I sign in to the "tenant" app with the configured account
    Then the "tenant" app home screen should be displayed
