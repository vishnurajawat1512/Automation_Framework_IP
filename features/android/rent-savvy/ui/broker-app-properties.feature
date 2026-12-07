@android @rent-savvy-app @rent-savvy-app-ui @broker-app
Feature: Broker app properties
  As a signed-in broker
  I want to browse, filter and open my properties
  So that I can start Rent Plans for them

  Background:
    Given I am signed in to the Rent Savvy "broker" app

  Scenario: Properties lists the broker's properties with search
    When I open the "broker" app "Properties" screen
    Then the app screen should show:
      | Properties                 |
      | Search by property name... |
      | / year                     |
    And the app controls should be available:
      | Home       |
      | Pipeline   |
      | Properties |

  Scenario: Property filters offer status, location and date filters
    When I open the "broker" app "Property filters" screen
    Then the app screen should show:
      | Filter Properties |
      | Status            |
      | All               |
      | Available         |
      | Unavailable       |
      | Rented            |
      | Emirate (All)     |
      | Area (All)        |
      | Date Range        |
    And the app controls should be available:
      | Reset         |
      | Apply Filters |

  # A Reserved property (an offer was accepted on it) has no Create New Application, so open an
  # Available one.
  Scenario: Property details show the listing and let the broker start an application
    When I open the "broker" app "Properties" screen
    And I open the first app list item containing "Available"
    Then the app screen should show:
      | Property Details       |
      | Additional information |
      | Property               |
      | Landlord               |
    And the app screen should show after scrolling:
      | PROPERTY NAME |
      | STREET NAME   |
      | LANDMARK      |
      | LOCATION URL  |
    And the app controls should be available:
      | Create New Application |
