@android
Feature: Android app navigation
  As an Android user
  I want to open a menu section
  So that I can navigate the application

  Scenario Outline: Open a section from the home screen
    Given the Android app is running
    When I open the Android menu item "<menuItem>"
    Then the Android screen should display "<screenTitle>"

    Examples:
      | menuItem | screenTitle |
      | App      | Action Bar  |
