## ADDED Requirements

### Requirement: Homepage post metadata

Homepage cards SHALL group the date, available categories and tags, and Read
more in one wrapping row without a divider, badges, word count or reading time.

#### Scenario: Multiple category paths and tags

- **WHEN** a post has several enabled categories and tags
- **THEN** each visible category path shows only its most specific name
- **AND** categories and tags use separate groups of plain links with one icon per group and localized commas within each group
- **AND** configured limits apply, with zero allowing all entries

#### Scenario: Narrow or missing metadata

- **WHEN** a phone displays a post
- **THEN** the first enabled category takes precedence over the first enabled tag
- **AND** the date and Read more remain available even if neither group is present

### Requirement: Responsive banner title

The homepage SHALL scale the banner title independently of global text sizing.

#### Scenario: Configured banner title

- **WHEN** the homepage banner is visible
- **THEN** its title uses 81% of the configured size below `sm` and the full size at wider widths
- **AND** subtitle sizing remains unchanged
