@ui @broker
Feature: Broker page navigation
  As a signed-in broker
  I want to navigate the broker workspace
  So that I can review the main broker pages

  Background:
    Given I am signed in to the broker app

  Scenario Outline: Open a broker page
    When I navigate to broker route "<route>"
    Then the broker route "<route>" should be displayed

    Examples:
      | route                              |
      | /ab-dashboard                      |
      | /ab-rnpl?pageNo=0&pageSize=10      |
      | /ab-rnpl/drafts                    |
      | /ab-rnpl/create                    |
      | /ab-properties?pageNo=0&pageSize=12|
      | /ab-properties/add                 |
      | /ab-earnings                       |
      | /profile                           |
