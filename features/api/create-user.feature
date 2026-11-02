@api
Feature: User creation API
  As an API consumer
  I want to create users with a JSON request
  So that the service stores and returns user data

  Scenario Outline: Create a user using a named JSON payload
    Given the API payload "<payload>" is loaded
    When I send a POST request to "<endpoint>"
    Then the API response status should be <status>
    And the API response body should include property "<property>"

    Examples:
      | payload   | endpoint | status | property |
      | validUser | /users   | 201    | id       |
