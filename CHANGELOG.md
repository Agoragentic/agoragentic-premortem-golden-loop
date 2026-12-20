# Changelog

All notable changes to Agoragentic Premortem Golden Loop are documented here.

## [0.1.11] - 2026-12-20

### Fixed
- Folder checks now treat links as references. Adding a URL alone no longer changes the ranking for an otherwise identical decision.
- Repeated audits exclude recognized Golden Loop reports from the evidence used to assess a plan. The inventory and hygiene checks still cover those files.

## [0.1.10] - 2026-12-16

### Changed
- Moved the repository and issue links to the Agoragentic organization.
- Request signed npm provenance explicitly in the release workflow.

## [0.1.9] - 2026-12-15

### Fixed
- Ignore URLs and inline web citations when selecting premortem risk categories while retaining references in the session context.
- Base category relevance on meaningful decision constraints instead of incidental words in links or boilerplate.

### Added
- Regression coverage proving URL-only changes do not alter ranking and substantive constraints do.

## [0.1.8] - 2026-12-15

### Fixed
- Distinguish common JavaScript and TypeScript references and generated values from literal credentials in local premortems.
- Check mixed lines for additional assignments and provider-specific matches even when one value is an example. Reports retain file and line evidence without printing matched values.

### Added
- Regression tests for source expressions, test fixtures, configuration values and redacted findings.

## [0.1.7] - 2026-07-22

### Security
- Block loopback, link-local, cloud-metadata, carrier-grade NAT, and RFC1918 targets unless the owner explicitly enables internal target checks.
- Validate DNS results and redirect destinations before opt-in target probes to prevent SSRF and redirect escapes.
- Stop exposing the configured absolute repository root through the unauthenticated external-agent descriptor.

### Fixed
- Record whether a Golden Loop run made opt-in network calls in the local receipt instead of always reporting `network_calls: false`.

### Added
- Public discovery and workflow-contract documentation for coding-agent integrations.
- Focused receipt-boundary and external-agent security regressions.

## [0.1.6] - 2026-05-24

- Initial npm release of the local premortem, Golden Loop readiness, conservative self-heal, MCP, and external-agent surfaces.
