@android @rent-savvy-app @rent-savvy-app-ui @tenant-app
Feature: Tenant app profile
  As a signed-in tenant
  I want to review my profile and settings
  So that my application details stay correct

  Background:
    Given I am signed in to the Rent Savvy "tenant" app

  Scenario: Profile shows the tenant's account and settings menu
    When I open the "tenant" app "Profile" screen
    Then the app screen should show the configured "tenant" account email
    And the app screen should show:
      | Profile            |
      | Account            |
      | Personal Details   |
      | Basic Details      |
      | Employment Details |
      | Payment            |
      | Payment Methods    |
    And the app screen should show after scrolling:
      | General Settings       |
      | Notifications          |
      | Payment Reminders      |
      | Language               |
      | EN                     |
      | عربي                   |
      | Help & Support         |
      | Terms & Conditions     |
      | Privacy Policy         |
      | Cookie Policy          |
      | Contact Us             |
      | Delete Account Request |
      | Logout                 |

  Scenario: Personal details show the tenant's identity
    When I open the "tenant" app "Personal Details" screen
    Then the app screen should show the configured "tenant" account email
    And the app screen should show after scrolling:
      | Personal details |
      | Name             |
      | Email            |
      | Phone number     |
      | Alternate number |
      | Date of birth    |
      | Nationality      |
      | Emirates ID      |
      | Marital status   |
      | Monthly income   |

  Scenario: Basic details show the tenant's background
    When I open the "tenant" app "Basic Details" screen
    Then the app screen should show after scrolling:
      | Basic details        |
      | Employment status    |
      | Monthly income       |
      | Place of birth       |
      | Living in UAE since  |
      | Education level      |
      | Marital status       |
      | Number of children   |
      | Number of dependents |

  Scenario: Employment details show the tenant's employer
    When I open the "tenant" app "Employment Details" screen
    Then the app screen should show after scrolling:
      | Employment details      |
      | Employment status       |
      | Job title               |
      | Monthly income          |
      | Employment start date   |
      | Employer name           |
      | Employer type           |
      | Employment city         |
      | Industry classification |
      | Work address            |

  Scenario: Payment methods from the profile list banks and cards
    When I open the "tenant" app "Payment Methods" screen
    Then the app screen should show:
      | Payment Methods |
      | My Banks        |
      | Add New Bank    |
      | My Cards        |
      | Add New Card    |

  Scenario Outline: <document> opens outside the app
    When I open the "tenant" app "Profile" screen
    Then tapping "<document>" should open it outside the "tenant" app

    Examples:
      | document           |
      | Terms & Conditions |
      | Privacy Policy     |
      | Cookie Policy      |
