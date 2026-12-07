@ui @tenant
Feature: Tenant profile page sections
  As a signed-in tenant
  I want to open profile sections
  So that I can review my account settings

  Background:
    Given I am signed in to the tenant app

  Scenario Outline: Open a profile section
    When I open the profile section "<section>"
    Then the profile section "<section>" should be displayed

    Examples:
      | section            |
      | Personal Details   |
      | Basic Details      |
      | Employment Details |
      | Payment Methods    |
