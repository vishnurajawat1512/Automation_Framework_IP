@ui @crm @crm-jobs @staging
Feature: CRM job scheduling and dispatch
  As a franchisee admin
  I want to book, schedule and dispatch jobs
  So that work reaches the right technician at the right time

  # Real staging changes in Admin Franchisee: books "QASched" test jobs and uses two QA
  # subcontractors (QASched TechA, QASched TechB) whose daily capacity the scenarios change.
  # Jobs are booked in the configured service area (CRM_JOB_SERVICE_AREA) a few days ahead, so
  # they never mix with today's real work.

  Background:
    Given I am signed in to the CRM as "admin"
    And the QA technicians exist in the CRM

  @crm-jobs-book
  Scenario: Book a job and every field is saved
    When I book a QA job for 3 days from now from 10:00 AM to 12:00 PM assigned to "QASched TechB"
    Then the job should be created with a job number
    And the saved job should match everything entered on the Book Job form
    And the job page should show the booked details

  @crm-jobs-book
  Scenario: Book a job only saves the tags the user chose
    When I book a QA job for 3 days from now from 1:00 PM to 3:00 PM assigned to "QASched TechB"
    Then the saved job should have no tags

  @crm-jobs-book
  Scenario: Book Job requires the mandatory fields
    When I open the Book Job form
    And I try to create the job without filling anything in
    Then no job should be created
    And the Book Job form should flag the required fields

  @crm-jobs-book
  Scenario: Book Job requires a technician
    When I open the Book Job form for 6 days from now
    And I try to create the job without picking a technician
    Then no job should be created

  @crm-jobs-capacity
  Scenario: Technician picker shows how many daily slots are left
    Given "QASched TechA" has 2 daily slots left 4 days from now
    When I open the Book Job form for 4 days from now
    Then the technician picker should show "QASched TechA" with "2 left"
    And the profile of "QASched TechA" should show "2 slots left" 4 days from now

  @crm-jobs-capacity
  Scenario: A full technician needs an explicit override
    Given "QASched TechA" has 1 daily slot left 4 days from now
    And I book a QA job for 4 days from now from 9:00 AM to 10:00 AM assigned to "QASched TechA"
    When I open the Book Job form for 4 days from now
    Then the technician picker should show "QASched TechA" as full
    When I pick "QASched TechA" as the technician
    Then the capacity override dialog should explain the daily limit is full
    When I choose another technician in the capacity override dialog
    Then "QASched TechA" should not be selected as the technician
    When I pick "QASched TechA" as the technician
    And I assign anyway in the capacity override dialog
    And I complete and create the QA job
    Then the job should be created with a job number
    And the saved job should be assigned to "QASched TechA"
    And "QASched TechA" should be 1 job over its daily capacity 4 days from now

  @crm-jobs-capacity @scrum-287
  Scenario: Overriding a full technician's capacity asks for a reason
    Given "QASched TechA" has no daily slots left 4 days from now
    When I open the Book Job form for 4 days from now
    And I pick "QASched TechA" as the technician
    Then the capacity override dialog should ask for a reason

  @crm-jobs-capacity
  Scenario: The API refuses an over-capacity assignment without an override
    Given "QASched TechA" has no daily slots left 4 days from now
    When a QA job for 4 days from now is created for "QASched TechA" through the API without an override
    Then the API should refuse it because the daily job assignment capacity is full
    When a QA job for 4 days from now is created for "QASched TechA" through the API with an override
    Then the API should create the job

  @crm-jobs-capacity
  Scenario: A technician with no capacity limit never needs an override
    Given "QASched TechB" has no daily capacity limit
    When I open the Book Job form for 4 days from now
    Then the technician picker should show "QASched TechB" without a slot count
    When I pick "QASched TechB" as the technician
    Then the capacity override dialog should not be shown

  @crm-jobs-capacity
  Scenario: Reassigning a job to a full technician needs an override
    Given "QASched TechA" has no daily slots left 4 days from now
    And I book a QA job for 4 days from now from 2:00 PM to 3:00 PM assigned to "QASched TechB"
    When I open the job page
    And I reassign the job to "QASched TechA" on the job page
    Then the capacity override dialog should explain the daily limit is full
    When I assign anyway in the capacity override dialog
    Then the saved job should be assigned to "QASched TechA"

  @crm-jobs-assign
  Scenario: Assign and reassign a technician from the job page
    Given I book a QA job for 3 days from now from 3:00 PM to 4:00 PM assigned to "QASched TechB"
    And "QASched TechA" has no daily capacity limit
    When I open the job page
    And I reassign the job to "QASched TechA" on the job page
    Then the saved job should be assigned to "QASched TechA"
    And the jobs list should show "QASched TechA" as the job's technician

  @crm-jobs-schedule
  Scenario Outline: The schedule <view> view shows the booked job
    Given I book a QA job for 3 days from now from 11:00 AM to 12:00 PM assigned to "QASched TechB"
    When I open the schedule in <view> view on the job's date
    Then the schedule should show the job

    Examples:
      | view  |
      | Day   |
      | Week  |
      | Month |

  @crm-jobs-schedule
  Scenario: Drag a job to a new time on the schedule
    Given I book a QA job for 3 days from now from 8:00 AM to 9:00 AM assigned to "QASched TechB"
    When I open the schedule in Week view on the job's date
    And I drag the job 2 hours later on the schedule
    Then the saved job should start at 10:00 AM 3 days from now

  @crm-jobs-schedule
  Scenario: Drag a job to another day on the schedule
    Given I book a QA job for 3 days from now from 8:00 AM to 9:00 AM assigned to "QASched TechB"
    When I open the schedule in Week view on the job's date
    And I drag the job 1 day later on the schedule
    Then the saved job should start at 8:00 AM 4 days from now

  @crm-jobs-status
  Scenario Outline: Change a job's status to <status>
    Given I book a QA job for 3 days from now from 4:00 PM to 5:00 PM assigned to "QASched TechB"
    When I open the job page
    And I change the job status to "<status>"
    Then the saved job status should be "<saved>"
    And the jobs list should show the job as "<saved>"

    Examples:
      | status      | saved       |
      | In Progress | IN_PROGRESS |
      | Pending     | PENDING     |
      | Done        | DONE        |
      | Cancelled   | CANCELLED   |

  @crm-jobs-live @scrum-300
  Scenario: The dashboard updates within seconds of a job change, without a refresh
    Given I book a QA job for 3 days from now from 5:00 PM to 6:00 PM assigned to "QASched TechB"
    And a second browser shows the CRM dashboard for this week
    When I open the job page
    And I change the job status to "Done"
    Then the second browser's dashboard should count the job as done within 10 seconds without reloading

  @crm-jobs-live @scrum-300
  Scenario: The Job Statistics report updates within seconds of a job change, without a refresh
    Given I book a QA job for 3 days from now from 6:00 PM to 7:00 PM assigned to "QASched TechB"
    And a second browser shows the Job Statistics report for this week
    When I open the job page
    And I change the job status to "Done"
    Then the second browser's Job Statistics should count the job as completed within 10 seconds without reloading

  @crm-jobs-list
  Scenario Outline: Sort the jobs list by <column> <direction>
    When I open the jobs list
    And I sort the jobs list by "<column>" <direction>
    Then the jobs list should be sorted by "<column>" <direction>

    Examples:
      | column     | direction  |
      | Job #      | ascending  |
      | Job #      | descending |
      | Created At | descending |
      | Client     | ascending  |

  @crm-jobs-list
  Scenario Outline: Filter the jobs list by the <status> status
    When I open the jobs list
    And I filter the jobs list by the "<status>" status
    Then every job in the list should have the "<status>" status
    And the list total should match the "<status>" count

    Examples:
      | status      |
      | Submitted   |
      | In Progress |
      | Pending     |

  @crm-jobs-list
  Scenario: Filter the jobs list by a date range
    Given I book a QA job for 3 days from now from 7:00 AM to 8:00 AM assigned to "QASched TechB"
    When I open the jobs list
    And I filter the jobs list to jobs created "Today"
    Then every job in the list should have been created today
    And the jobs list should include the booked job

  @crm-jobs-list
  Scenario: Search the jobs list by job number
    Given I book a QA job for 3 days from now from 7:00 AM to 8:00 AM assigned to "QASched TechB"
    When I open the jobs list
    And I search the jobs list for the job number
    Then the jobs list should show only the booked job

  @crm-jobs-list
  Scenario: Filter the jobs list by technician
    Given I book a QA job for 3 days from now from 7:00 AM to 8:00 AM assigned to "QASched TechB"
    When I open the jobs list
    And I filter the jobs list by the technician "QASched TechB"
    Then every job in the list should be assigned to "QASched TechB"
    And the jobs list should include the booked job
