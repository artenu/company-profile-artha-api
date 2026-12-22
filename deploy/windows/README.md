# Artha CMS production deployment (Windows)

Production follows the ATMS/AMS pattern: immutable releases, a current junction, global PM2,
shared nginx, a pre-deploy backup, health check, and automatic code rollback.

## One-time preparation

Run this once from an Administrator PowerShell:

    cd "D:\ARMADA_SYSTEM\Artha Company Profile\company-profile-artha-api\deploy\windows"
    .\install-server.ps1

Manual prerequisites before the first real deployment:

1. Create the PostgreSQL role and database named artha_cms on local PostgreSQL 17.
2. Fill D:\ARMADA_SYSTEM\ArthaCMS\config\.env; never commit this file.
3. Point public and split DNS for cms.artha.co.id to this server.
4. Issue the certificate with the existing win-acme flow and place the PEM files in
   C:\nginx\certs using the names from the candidate nginx config.

## Build-only verification

This creates a release but does not connect to production DB or touch PM2/nginx:

    cd D:\ARMADA_SYSTEM\ArthaCMS\scripts
    .\deploy-release.ps1 -DryRun

## First/next deployment

    cd D:\ARMADA_SYSTEM\ArthaCMS\scripts
    .\deploy-release.ps1

Order: fetch, build backend/admin, install production dependencies, backup DB/uploads, Drizzle
migrate, smoke test on 127.0.0.1:4311, switch current, PM2, health check, and pm2 save.
A failed post-switch health check restores the previous code release. Database migrations are not
automatically reversed.

After the first deployment only, create the admin account and import the website's existing
articles and their cover images:

    cd D:\ARMADA_SYSTEM\ArthaCMS\scripts
    .\create-admin.ps1
    .\import-news.ps1

## Automatic deploy (CI/CD)

`.github/workflows/ci-cd.yml` runs lint, builds and tests on every pull request and push to
develop/main. CD is pull-based, matching AMS: the scheduled task on ARMADA-SRV checks `main`
every two minutes and deploys the exact commit only after the `Lint, build & test` check passes.
GitHub never connects to the server, so no inbound port or self-hosted Actions runner is needed.

One-time setup:

1. No GitHub token is required because `company-profile-artha-api` is public. An optional
   read-only token may be stored in `D:\ARMADA_SYSTEM\ArthaCMS\config\github-token.txt` only
   when a higher GitHub API rate limit is needed.

2. From an Administrator PowerShell, install the current deployment scripts:

       cd "D:\ARMADA_SYSTEM\Artha Company Profile\company-profile-artha-api\deploy\windows"
       .\install-server.ps1

3. Check what the agent would do without deploying:

       cd D:\ARMADA_SYSTEM\ArthaCMS\scripts
       .\Invoke-ArthaCmsAutoDeploy.ps1 -DryRun

4. Register the task. Windows asks once for the password of the account that owns the CMS PM2
   process:

       .\Register-ArthaCmsAutoDeployTask.ps1

5. Protect `main` and `develop` in GitHub and require the `Lint, build & test` check.

The task is `\ArthaCMS\Artha CMS Auto Deploy`. Its log is in
`D:\ARMADA_SYSTEM\ArthaCMS\logs\cd`. Pause or resume it with:

    .\Register-ArthaCmsAutoDeployTask.ps1 -Disable
    .\Register-ArthaCmsAutoDeployTask.ps1 -Enable

## Rollback and backup

    .\rollback.ps1 -List
    .\rollback.ps1
    .\backup.ps1 -Label manual

The persistent upload directory is D:\ARMADA_SYSTEM\ArthaCMS\uploads; every release contains an
uploads junction to that directory.
