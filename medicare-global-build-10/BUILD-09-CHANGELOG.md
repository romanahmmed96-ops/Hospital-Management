# MEDICARE Global — Build 09 Changelog

## International Support — Country & Language System
- Preserves the Build 08 React application, navigation modules, API integrations, clinical records, and existing data models.
- Adds a country selector for Bangladesh, India, United States, United Kingdom, Canada, Australia, and United Arab Emirates.
- Adds Bengali and English language selection in the global header.
- Persists country and language choices in browser local storage and applies the selected language to the document language attribute.
- Adds a Country & Language Settings page with regional currency, locale-specific date/currency previews, timezone, local-time preview, and country emergency-number reference.
- Keeps Bangladesh as the default launch country.

## Scope and limitations
- The current interface has Bengali and English language options; not every hard-coded label or server-generated message across every module is fully localized yet.
- Country and language preferences are browser-local, not synchronized to a user account or backend profile.
- Currency is currently a regional display/formatting preference only. No currency conversion, payment processing, tax calculation, or exchange-rate service is included.
- The timezone preview uses the selected country's primary timezone; countries with multiple time zones need a more granular city/region selector.
- Emergency numbers are informational references for the selected country. Confirm local emergency contact details before operational deployment; this prototype does not place emergency calls or dispatch services.
- Country selection does not change the existing hospital search coverage, clinical rules, legal compliance, or provider availability.
