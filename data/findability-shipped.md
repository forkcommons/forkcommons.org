# Findability phases 3 and 4, shipped 2026-12-27

- Topics and website links set on 113 repositories. Old values: findability-before.json.
- "A Fork Commons project" link, canonical tags, sitemaps and README line pushed to the listed product repositories and their sites.
- 18 archived repositories were unarchived, changed and archived again.
- Protected repositories went through a pull request from branch findability/fork-commons-link (TownLight modules, ScadMill, TownReporter).
- Check: 74 of 75 product sites show the link and 75 have a sitemap. local-ai-control-center shows it at /landing/ only; its root page was already blank.

Undo: revert the commit or pull request that added the Fork Commons link in that repository; restore topics and website links from findability-before.json.

## 2026-12-28: three gaps from the BeeLink audit, fixed

- townlight.org: Fork Commons link on every page except the utilities redirect stub, canonical tags, sitemap.xml (105 pages), robots.txt, README line.
- textflowkit.org: footer link, sitemap.xml, robots.txt.
- local-ai-control-center: sitemap moved into landing/.
- Undo: revert the commits dated 2026-12-28 in those three repositories.
- Left: Google Search Console and Bing registration; phase 5 drafts not sent.

## 2026-12-29: Google and Bing registration
- Google Search Console: added domain properties forkcommons.org and townlight.org (both verified) and submitted each /sitemap.xml.
- Bing Webmaster Tools: imported both from Search Console and submitted each /sitemap.xml. Bing has view-only access to Search Console.
- DNS (Hostinger): one TXT record added at the apex of each domain, value starts google-site-verification=.
- Undo: remove those two TXT records, remove the two properties in each tool, and remove bing.com access in the Google Account.
- Not checked yet: whether Google or Bing has read the page lists or indexed pages.
