@ui @tenant
Feature: Tenant login
  As a tenant
  I want to sign in to Rent Savvy
  So that I can access my tenant dashboard

  Scenario: Sign in with the configured tenant account
    Given I open the tenant sign-in page
    When I sign in with the configured tenant account
    Then the tenant dashboard should be displayed
