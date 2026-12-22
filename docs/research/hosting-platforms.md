# Hosting platforms: zero cost and real infrastructure as code

Research for issue #3. Checked on 2026-12-18 against the providers' own docs, pricing pages and provider registries. Every figure below was read from the linked page on that date. Free tiers change often, so recheck before relying on a number.

This file reports facts and trade-offs. The hosting decision belongs to a later ticket with the owner. The recommendation at the end is only a recommendation.

## Question

Which hosts for a mostly static personal site let OpenTofu or Terraform manage real resources (DNS, hosting, security headers, an email alias on the domain) at a running cost near zero? Known context: DNS for the domain is already on Cloudflare, and the old site is on Vercel's free tier.

## Short answer

- **Cloudflare** is the only platform of the four that covers every requirement inside one provider at no cost: hosting, pull request previews, headers, DNS and email forwarding, all with Terraform resources.
- **Vercel** covers hosting, previews, headers and domains well on its free Hobby plan and has a broad provider, but has no email service, so the alias would still be Cloudflare Email Routing. That means two providers.
- **AWS** can be free through the CloudFront Free flat-rate plan and has the deepest provider, but it needs the most resources, has no built-in pull request previews for S3 plus CloudFront, restricts custom response header policies on the Free plan, and has no built-in email forwarding.
- **GitHub Pages** is free and simple but has no documented way to set response headers, no pull request previews and no email. It only meets the requirements with Cloudflare proxied in front of it.

## Comparison

| | Cloudflare (Workers static assets or Pages) | Vercel (Hobby) | AWS (S3 plus CloudFront Free plan) | GitHub Pages |
| --- | --- | --- | --- | --- |
| Price | $0 | $0 | $0 plan, some pay as you go extras | $0 |
| Traffic allowance | Static asset requests free and unlimited | 100 GB transfer, 1M CDN requests per month | 100 GB transfer, 1M requests per month | 100 GB per month (soft) |
| Build allowance | Workers Builds: 3,000 minutes per month. Pages: 500 builds per month | 100 deployments per day, 45 minute build limit | None built in (use GitHub Actions) | 10 builds per hour (soft), not applied to Actions workflows |
| Preview per pull request | Yes | Yes | Not built in | No |
| Security headers | `_headers` file, or Transform Rules | `vercel.json`, or project routes | Managed policies only on Free plan, or a CloudFront Function | No documented mechanism |
| Custom domain with Cloudflare DNS | Native | Works, record must be DNS only | Works with external DNS (not verified for the flat-rate plan) | Works |
| Email alias forwarding | Email Routing, free | None | None built in (SES plus Lambda) | None |
| Provider | `cloudflare/cloudflare` 5.30.0 | `vercel/vercel` 5.33.3 | `hashicorp/aws` 6.75.0 | `integrations/github` 6.13.0 |
| Usage terms | No personal use restriction found | Personal or non-commercial use only | None relevant | Not a general free web host for businesses |

## Provider versions

Read from the Terraform Registry API and the OpenTofu Registry API on 2026-12-18. All four are present in the OpenTofu registry at the same latest version.

| Provider | Latest | Published | Tier (Terraform Registry) |
| --- | --- | --- | --- |
| `cloudflare/cloudflare` | 5.30.0 | 2026-12-05 | partner |
| `vercel/vercel` | 5.33.3 | 2026-12-18 | partner |
| `hashicorp/aws` | 6.75.0 | 2026-12-03 | official |
| `integrations/github` | 6.13.0 | 2026-07-08 | partner |

Sources: `https://registry.terraform.io/v1/providers/<namespace>/<name>` and `https://registry.opentofu.org/v1/providers/<namespace>/<name>/versions`. The latest OpenTofu release reported by the GitHub API was v1.13.12, published 2026-12-17 (https://github.com/opentofu/opentofu/releases).

## Cloudflare

Cloudflare has two static hosting products. The Pages docs now say: "For new static sites and full-stack applications, start with Cloudflare Workers" (https://developers.cloudflare.com/pages/). No deprecation or end date for Pages was found, and the migration guide does not state one (https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/).

### Free tier limits

- Workers static assets: "Requests to static assets are free and unlimited" and there is no charge for storing assets (https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). Pages says the same for static asset requests on free and paid plans (https://developers.cloudflare.com/pages/functions/pricing/).
- Workers Free plan: 100,000 Worker invocations per day, 10 ms CPU per request, 20,000 static files per Worker version, 25 MiB per file (https://developers.cloudflare.com/workers/platform/limits/). The daily request limit only matters if Worker code runs in front of the assets.
- Workers Builds on the free plan: 3,000 build minutes per month, 1 concurrent build, 20 minute timeout (https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/).
- Pages Free plan: 500 builds per month, 1 concurrent build, 20 minute timeout, 20,000 files, 25 MiB per file, 100 custom domains per project, 100 projects per account (https://developers.cloudflare.com/pages/platform/limits/).

### Preview deployments

- Pages: every pull request from the repository itself gets a unique preview URL plus a branch alias, with GitHub check runs. Pull requests from forks do not get previews. Preview URLs are public by default and can be put behind Cloudflare Access (https://developers.cloudflare.com/pages/configuration/preview-deployments/, https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).
- Workers: a Preview is created per branch by running `wrangler preview` (Wrangler 4.135.0 or later). With Workers Builds connected to GitHub, Cloudflare posts a pull request comment with the build status and a Preview URL for builds that run `wrangler preview`. Free plan: 100 Previews per Worker. Preview URLs are public by default, can be protected with Access, and `workers.dev` previews send `X-Robots-Tag: noindex` (https://developers.cloudflare.com/workers/previews/, https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/).
- The migration guide rates Workers branch deploy controls as partial compared with Pages.

### Security headers

- A `_headers` file in the static output sets response headers on both products: up to 100 rules, 2,000 characters per line. It does not apply to responses generated by Worker or Pages Function code (https://developers.cloudflare.com/workers/static-assets/headers/, https://developers.cloudflare.com/pages/configuration/headers/).
- Response Header Transform Rules can set, add or remove headers at the zone level and can be created by API or Terraform. The Free plan allows 10 active Transform Rules (https://developers.cloudflare.com/rules/transform/response-header-modification/, https://developers.cloudflare.com/rules/transform/).

### Domain and DNS

- DNS is already on Cloudflare, which is the simplest case. Workers custom domains only work for zones whose nameservers are managed by Cloudflare, which this domain satisfies (migration guide above).

### Email forwarding

- Email Routing forwards mail for addresses on the domain to verified destination addresses and is "Available on Free and Paid plans" (https://developers.cloudflare.com/email-routing/).
- It requires Cloudflare DNS. Onboarding adds MX, SPF and DKIM records. Onboarding fails if MX records from another provider already exist (https://developers.cloudflare.com/email-routing/get-started/enable-email-routing/).
- Limits: 200 routing rules per domain, 200 destination addresses per account, 25 MiB inbound message size (https://developers.cloudflare.com/email-routing/limits/).
- A destination address must be verified by clicking a link in an email before a rule can use it. That one step cannot be done by infrastructure as code.

### What the provider manages

Confirmed in the provider docs at https://github.com/cloudflare/terraform-provider-cloudflare/tree/main/docs/resources:

- DNS: `cloudflare_dns_record`, `cloudflare_zone`, `cloudflare_zone_setting`, `cloudflare_zone_dnssec`.
- Hosting: `cloudflare_pages_project` (including the Git source and build config) and `cloudflare_pages_domain`, or `cloudflare_worker`, `cloudflare_worker_version`, `cloudflare_workers_deployment`, `cloudflare_workers_script` and `cloudflare_workers_custom_domain` (which has a `previews_enabled` flag).
- Headers: `cloudflare_ruleset` for Transform Rules. `cloudflare_workers_script` also accepts the contents of a `_headers` file in `assets.config.headers`.
- Email: `cloudflare_email_routing_settings`, `cloudflare_email_routing_dns`, `cloudflare_email_routing_address`, `cloudflare_email_routing_rule`, `cloudflare_email_routing_catch_all`.
- Related: `cloudflare_security_txt`, `cloudflare_web_analytics_site`, `cloudflare_zero_trust_access_application` for protecting previews.

Caveats:

- Cloudflare's own guidance is to let Wrangler handle builds and versions and to use Terraform for the Worker and its deployment (https://developers.cloudflare.com/workers/platform/infrastructure-as-code/). In practice the site content is deployed by CI, and Terraform owns everything around it. This is true of all four platforms.
- The `cloudflare_workers_script` docs describe `cloudflare_worker`, `cloudflare_worker_version` and `cloudflare_workers_deployment` as beta.
- The destination address in `cloudflare_email_routing_address` is a personal mailbox. In a public repository it must come from a private variable, never from a committed file.

## Vercel

### Free tier limits (Hobby)

- Included per month: 100 GB Fast Data Transfer, 1,000,000 CDN requests, 1,000,000 function invocations. 200 projects, 50 domains per project, 100 deployments per day (https://vercel.com/docs/plans/hobby).
- 45 minute build limit and 2,048 routes per deployment (https://vercel.com/docs/limits).
- There is no overage billing on Hobby. When a limit is exceeded the feature is unavailable until 30 days have passed, and Vercel can pause a Hobby team (https://vercel.com/docs/plans/hobby, https://vercel.com/docs/limits/fair-use-guidelines).
- Terms: "You shall only use the Services under a Hobby plan for your personal or non-commercial use" (https://vercel.com/legal/terms). No definition of commercial use was found on the pages read, so whether a job seeker's portfolio is clearly inside the line could not be verified from primary text. The existing site already runs on this plan.

### Preview deployments

- A preview deployment is created for every push to a non-production branch and every pull request, with links in pull request comments. New projects protect previews with Vercel Authentication by default, and previews send `X-Robots-Tag: noindex` (https://vercel.com/docs/deployments/environments).

### Security headers

- `headers` in `vercel.json`, matched by path, applies to static files and functions (https://vercel.com/docs/project-configuration/vercel-json).
- The provider's `vercel_project_route` resource manages project level routing rules, including transforms on `response.headers`, so headers can also live in Terraform (https://github.com/vercel/terraform-provider-vercel/blob/main/docs/resources/project_route.md).

### Domain and DNS

- A domain on external DNS works by adding the A or CNAME record Vercel specifies. With Cloudflare, the record must be DNS only, because a proxied record stops Vercel from validating the domain and issuing the certificate (https://vercel.com/docs/domains/managing-dns-records).
- Vercel does not serve custom domains over IPv6 (same page).

### Email forwarding

- None. "Vercel does not host mailboxes or provide a domain email service" (https://vercel.com/docs/domains/managing-dns-records). The alias would be Cloudflare Email Routing, managed by the Cloudflare provider.

### What the provider manages

Confirmed at https://github.com/vercel/terraform-provider-vercel/tree/main/docs/resources: `vercel_project` (including the Git repository link), `vercel_project_domain`, `vercel_project_route`, `vercel_bulk_redirects`, `vercel_project_environment_variable`, `vercel_project_deployment_protection`, `vercel_firewall_config`, `vercel_dns_record` (only useful if DNS moves to Vercel) and `vercel_deployment`.

The apex and `www` records would be `cloudflare_dns_record` resources, so a Vercel setup uses two providers.

## AWS

### Free tier limits

- CloudFront flat-rate Free plan: $0 per month, 1M requests and 100 GB data transfer per month, 5 GB of S3 Standard storage credit, a TLS certificate, always-on DDoS protection, CloudFront Functions and up to 5 WAF rules. No overage charges: sustained excess can lead to reduced performance instead of a bill. Up to 3 Free plans per account, one apex domain per plan (https://aws.amazon.com/cloudfront/pricing/, https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html).
- A WAF web ACL must stay associated with the distribution while it is on a plan (same guide).
- Lambda@Edge is billed pay as you go on every plan tier (same guide).
- Route 53 costs $0.50 per hosted zone per month unless the zone is attached to the plan (https://aws.amazon.com/route53/pricing/). With DNS staying on Cloudflare, no hosted zone is needed. Whether the Free plan has any requirement to use Route 53 could not be verified.
- Amplify lists a Basic plan at $0 per month with 100 GB data transfer, 1M CDN requests and 5 vCPU hours including builds, where usage past an allowance pauses instead of billing (https://aws.amazon.com/amplify/pricing/). The Amplify docs currently describe a new generation of the product, and it could not be verified how the Terraform resources `aws_amplify_app` and `aws_amplify_branch` map to it.

### Preview deployments

- S3 plus CloudFront has no pull request preview feature. It would have to be built in CI (for example a path or bucket per pull request). No AWS doc claims otherwise.
- Amplify creates a preview deployment per pull request and comments on the pull request. Fork pull requests need per-commit authorization (https://docs.aws.amazon.com/amplify/latest/userguide/pr-previews.html).

### Security headers

- CloudFront response headers policies can add `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options` and others (https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/adding-response-headers.html).
- On the flat-rate plans, custom response header policies are listed only for Business and Premium. Free and Pro get AWS managed policies only. CloudFront Functions are included on Free and can modify headers (flat-rate guide above). So a custom Content Security Policy on the Free plan needs a CloudFront Function or the pay as you go model.

### Email forwarding

- SES can receive mail, but its receipt rule actions are: add header, bounce, Lambda, S3, SNS, stop and WorkMail. There is no forward action, so forwarding means writing a Lambda function (https://docs.aws.amazon.com/ses/latest/dg/receiving-email-action.html).
- Inbound mail costs $0.10 per 1,000 emails plus $0.09 per 1,000 chunks of 256 KB. New accounts get credits, not a standing free allowance (https://aws.amazon.com/ses/pricing/).

### What the provider manages

Everything, with more resources than the others: `aws_s3_bucket`, `aws_cloudfront_distribution`, `aws_cloudfront_origin_access_control`, `aws_cloudfront_response_headers_policy`, `aws_cloudfront_function`, `aws_acm_certificate`, `aws_wafv2_web_acl`, `aws_ses_receipt_rule`, and `aws_pricingplanmanager_subscription` for the flat-rate plan itself (https://github.com/hashicorp/terraform-provider-aws/tree/main/website/docs/r). The DNS records would still be `cloudflare_dns_record`.

## GitHub Pages

### Free tier limits

- Published site up to 1 GB, soft bandwidth limit of 100 GB per month, soft limit of 10 builds per hour that does not apply to custom GitHub Actions workflows, 10 minute deployment timeout. It is "not intended for or allowed to be used as a free web-hosting service" for running an online business (https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
- Plan availability for public repositories was not stated on the pages read.

### Preview deployments

- None. The official workflow skips the deploy step for pull requests (https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). The feature request has been open since 2021, and the last staff comment found (November 2023) gave no date (https://github.com/orgs/community/discussions/7730).

### Security headers

- The GitHub Pages docs describe no way to set response headers. Community threads state that custom headers are not supported (https://github.com/orgs/community/discussions/54257, https://github.com/orgs/community/discussions/84963). This is not confirmed by an official doc page, only by the absence of one.
- Headers could be added by proxying the site through Cloudflare and using Response Header Transform Rules, which makes Cloudflare a required part of the setup anyway.

### Domain and DNS

- Apex domains use A, ALIAS or ANAME records and subdomains use CNAME records at the DNS provider. GitHub recommends verifying the domain to prevent takeover (https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages).

### Email forwarding

- None. Not mentioned anywhere in the Pages docs.

### What the provider manages

- `github_repository_pages` manages the build type (branch or Actions workflow), the custom domain (`cname`) and `https_enforced` (https://github.com/integrations/terraform-provider-github/blob/main/docs/resources/repository_pages.md). The same provider can manage the repository itself, branch rules and Actions secrets, which is useful whichever host is chosen.

## Trade-offs

- **Number of providers.** Cloudflare alone covers all four resource kinds. Vercel, AWS and GitHub Pages each still need the Cloudflare provider for DNS and email.
- **How much the infrastructure code actually does.** On Cloudflare the code would hold DNS records, the hosting project and its domain, header rules and email routing. On Vercel it holds the project, domain, routes and protection settings. On AWS it holds the most (bucket, distribution, certificate, web ACL, function, plan), which shows more skill but is more to maintain for a static site. On GitHub Pages it holds very little.
- **Product direction.** Cloudflare steers new projects to Workers over Pages. Pages has the more mature pull request preview flow today. Workers previews need a `wrangler preview` build step.
- **Terms.** Vercel Hobby is limited to personal or non-commercial use. The other free tiers have no comparable restriction that affects a portfolio.
- **Failure mode at the limit.** Cloudflare static requests are unmetered. Vercel Hobby pauses. The CloudFront Free plan degrades performance without billing. GitHub Pages limits are soft.
- **Manual steps left over.** On every platform, connecting the Git provider app and creating API tokens is manual. On Cloudflare, verifying the email destination address is also manual.

## Not verified

- The exact boundary of "non-commercial" on Vercel Hobby.
- Whether the CloudFront Free flat-rate plan has any requirement tied to Route 53 when DNS is external.
- How the current Amplify generation maps to `aws_amplify_app` in the AWS provider.
- An official GitHub statement that Pages cannot set custom response headers.
- Whether Workers Builds creates previews for pull requests from forks.
- No resource was applied. All provider claims come from reading the provider docs, not from running a plan.

## Recommendation (not a decision)

Cloudflare fits best: it is the only option where one provider manages DNS, hosting, headers and the email alias at no cost, and DNS is already there. Between its two products, Workers with static assets is where Cloudflare directs new projects, while Pages has the simpler pull request preview flow. That choice, and whether the AWS option is worth its extra weight as a demonstration of skill, are for the decision ticket.
