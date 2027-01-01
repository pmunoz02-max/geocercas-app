# Android Preview v31: source and audited recovery change

Source only; no signing keys, credentials, local configuration or device data. Full Android source is in ANDROID_SOURCE_V31.zip. The three changed files are also supplied as plain text for review.

Source SHA-256: 634b8c493685411fa8e5168c8d923f828cd73c8d5d94ee7f295654b572203855.

104/104 focused tests and Android build exit 0. Same Preview package/certificate/backend. Applied steps are skipped only after verifying original absence and retained evidence where applicable. The five-minute actor fence is unchanged. See ../../changes/2027-01-01-evolution-phase6b-legacy-recovery-v31.md for the material finding and tests.

The source archive intentionally excludes gradle.properties, local.properties and keystore.properties; provide Preview configuration through your established local setup. No APK is published in this directory. Physical disposition results are recorded separately; this source snapshot is not a claim of completed cleanup.
