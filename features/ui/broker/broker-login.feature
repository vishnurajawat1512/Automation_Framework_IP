@ui @broker
Feature: Broker login
  As a broker
  I want to sign in to Rent Savvy
  So that I can access broker tools

  Scenario: Sign in with the configured broker account
    Given I open the broker sign-in page
    When I sign in with the configured broker account
    Then the broker dashboard should be displayed
