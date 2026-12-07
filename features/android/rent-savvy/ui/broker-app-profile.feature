@android @rent-savvy-app @rent-savvy-app-ui @broker-app
Feature: Broker app profile
  As a signed-in broker
  I want to see my account, notification and support settings
  So that I can manage how the app works for me

  Background:
    Given I am signed in to the Rent Savvy "broker" app
    And I open the "broker" app "Profile" screen

  Scenario: Profile shows the broker's account details
    Then the app screen should show:
      | Profile          |
      | Personal Details |
      | Email            |
      | Phone            |
      | Agency           |
    And the app screen should show the configured "broker" account email
    And the app controls should be available:
      | Edit |

  Scenario: Profile offers language, notification and support settings
    Then the app screen should show after scrolling:
      | Language            |
      | EN                  |
      | عربي                |
      | Notifications       |
      | Renewal Reminders   |
      | Application Updates |
      | Payments            |
      | Help & Support      |
      | How It Works        |
      | Contact Us          |

  Scenario: How It Works opens the referral fee guide
    When I tap "How It Works" in the app
    Then the app screen should show:
      | About Referral Fees |
      | What you earn       |
      | How it works        |
