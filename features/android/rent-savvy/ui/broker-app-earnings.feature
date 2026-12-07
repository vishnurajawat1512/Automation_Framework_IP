@android @rent-savvy-app @rent-savvy-app-ui @broker-app
Feature: Broker app earnings and commissions
  As a signed-in broker
  I want to review my earnings, commissions and how I get paid
  So that I can track money owed to my agency

  Background:
    Given I am signed in to the Rent Savvy "broker" app

  Scenario: Earnings screen explains where payments go
    When I open the "broker" app "Earnings" screen
    Then the app screen should show:
      | Earnings                          |
      | Payments go to your broker agency |
      | YTD Earnings                      |
      | Referral fee                      |
      | Commission                        |
      | 0.0% vs last year                 |
      | Pending Commission                |
      | Recent payments                   |
    And the app controls should be available:
      | Earnings Info |
      | Referral fee  |
      | Commission    |

  Scenario: Earnings referral fee tab explains the referral fee
    When I open the "broker" app "Earnings" screen
    And I tap "Referral fee" in the app
    Then the app screen should show:
      | No referral fees yet                                                    |
      | Referral fees from Rent Plans will appear here once they are active.    |
      | How Rent Plan referral fees work                                        |

  Scenario: Earnings commission tab lists commission payments
    When I open the "broker" app "Earnings" screen
    And I tap "Commission" in the app
    Then the app screen should show:
      | Recent payments |
      | view all →      |
      | Net receivable  |
    And the app controls should be available:
      | Preview |
      | Share   |

  Scenario: On the way opens the earnings breakdown
    When I tap "On the way" in the app
    Then the app screen should show:
      | Earnings                          |
      | Payments go to your broker agency |
      | Pending Commission                |

  Scenario: Get Paid explains the two ways money reaches the broker
    When I open the "broker" app "Get Paid" screen
    Then the app screen should show:
      | Get Paid                                    |
      | Two ways money reaches you                  |
      | One you request, one arrives automatically. |
      | Commission                                  |
      | Your fee for closing a deal                 |
      | Rent plan referral fee                      |
      | Calculated automatically                    |
    And the app controls should be available:
      | Continue With Commission |

  Scenario: Commission links lists commissions with search
    When I open the "broker" app "Commissions" screen
    Then the app screen should show:
      | Commissions               |
      | Search by tenant name...  |
      | Pending                   |
      | Net receivable            |
    And the app controls should be available:
      | Preview |
      | Share   |
