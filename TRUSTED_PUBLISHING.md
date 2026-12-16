# npm Trusted Publishing

Publish `agoragentic-premortem-golden-loop` through GitHub Actions OIDC with signed npm provenance. Do not add an npm token to repository secrets.

Configure the npm package trusted publisher with:

```text
Provider: GitHub Actions
Organization/user: Agoragentic
Repository: agoragentic-premortem-golden-loop
Workflow filename: publish.yml
```

The release tag must equal `v` plus the version in `package.json`, for example `v0.1.10`. The workflow reruns the complete release check and fails closed when the tag and package version differ.
