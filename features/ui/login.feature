@ui
Feature: Web sign-in
  As a customer
  I want to sign in to the web application
  So that I can access protected pages

  Scenario Outline: Sign-in displays the expected result
    Given I open the sign-in page
    When I sign in with username "<username>" and password "<password>"
    Then the sign-in result should contain "<message>"

    Examples:
      | username | password             | message                     |
      | tomsmith | SuperSecretPassword! | You logged into a secure area! |
      | invalid  | not-a-password       | Your username is invalid!      |
