@android @rent-savvy-app @rent-savvy-app-ui @broker-app
Feature: Broker app home screen
  As a signed-in broker
  I want the home screen to summarise my earnings and pipeline
  So that I can reach every broker workflow from one place

  Background:
    Given I am signed in to the Rent Savvy "broker" app

  Scenario: Home screen shows the earnings and pipeline summary
    Then the app screen should show:
      | Earned in 2026      |
      | View details        |
      | On the way          |
      | Active applications |
      | Commission links    |
      | Renewals due        |
    And the app screen should show after scrolling:
      | Paid within 14 days of rent plan’s start date |
      | Send a new rent plan                          |
      | Earn at least                                 |
      | Recent activity                               |
      | Savvy Benefits                                |

  Scenario: Home screen offers the broker quick actions and navigation
    Then the app controls should be available:
      | View details              |
      | On the way                |
      | Request                   |
      | Send a                    |
      | Estimate                  |
      | Active applications       |
      | Active applications info  |
      | Commission links          |
      | Renewals due              |
      | Renewals due info         |
      | Send a new rent plan      |
      | Home                      |
      | Pipeline                  |
      | Properties                |

  Scenario: Analytics shows the key performance indicators
    When I open the "broker" app "Analytics" screen
    Then the app screen should show:
      | Analytics                  |
      | Key performance indicators |
      | YTD Earnings               |
      | Conversion                 |
      | 30 Days                    |
      | 90 Days                    |
      | All Time                   |
      | Total Earnings             |
    And the app screen should show after scrolling:
      | Top performing properties |

  Scenario Outline: Analytics can switch the reporting period to <period>
    When I open the "broker" app "Analytics" screen
    And I tap "<period>" in the app
    Then the app screen should show:
      | Total Earnings |
      | <period>       |

    Examples:
      | period   |
      | 30 Days  |
      | 90 Days  |
      | All Time |

  Scenario: Referral fee guide explains what the broker earns
    When I open the "broker" app "Referral Fees" screen
    Then the app screen should show after scrolling:
      | About Referral Fees                                            |
      | What you earn                                                  |
      | New leases: earn 1.5% of annual rent                           |
      | Minimum payout:                                                |
      | 2,000                                                          |
      | Maximum payout:                                                |
      | 3,500                                                          |
      | Renewal: earn 0.5% of annual rent                              |
      | How it works                                                   |
      | Refer a tenant                                                 |
      | Onboard a tenant on RentSavvy and create a rent plan for them. |
      | Rent plan gets activated                                       |
      | Get paid automatically                                         |
