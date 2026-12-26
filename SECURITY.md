# Security and recovery

Report concerns through GitHub private vulnerability reporting when enabled. Send reproduction steps with synthetic data only. Do not send private archives, credentials, private screenshots or session traces.

Treat imports as untrusted. Serve only public on a dedicated HTTPS origin with injected analytics disabled. Review CSP, assets and the exact worker build on the preview. The worker serves a fixed allowlist. The parser worker accepts only a local job, has a bounded run time and can be terminated. Blob workers are required for portable builds. Review changes to worker sources, script hashes and release outputs together.

For a faulty build, stop promotion and identify its release.json version. Restore the last reviewed safe source, regenerate outputs, verify offline migration with two tabs, then use a reviewed rollback deployment. Do not restore historical APK distributions. Inform users to close old tabs and obtain a corrected copy online. Remove site data if an old worker persists. Disconnected files and downloaded copies cannot be recalled remotely.
