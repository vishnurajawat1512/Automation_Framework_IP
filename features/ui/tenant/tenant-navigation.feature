@ui @tenant
Feature: Tenant page navigation
  As a signed-in tenant
  I want to move between the main tenant pages
  So that I can review my dashboard, payments, and profile

  Background:
    Given I am signed in to the tenant app

  Scenario Outline: Open a main tenant page
    When I navigate to tenant route "<route>"
    Then the tenant route "<route>" should be displayed

    Examples:
      | route         |
      | /te-dashboard |
      | /te-payments  |
      | /profile      |
