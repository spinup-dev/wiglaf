# What only you can do

In the order it's needed. CI and the merge bot work already, so agents can start now. The app, the key and the protection of `main` make it safe from a mistake, and make the score count. The swarm goes on with fakes meanwhile, and nothing here stops it before the gate that's named. What it finds later shows with `node build/next.mjs notes`. Settings go into `deploy/.env` on the server, never into the repo.

## Before the first agent starts

| | What | Good to know | Goes into |
| --- | --- | --- | --- |
| [x] | A place where CI is free | `https://github.com/spinup-dev/wiglaf` is public and has the same history as the private `zeishdev/wiglaf`. The agents work there for now | |
| [ ] | Before the work moves home: a paid GitHub plan for the organization `zeishdev`, Team or Enterprise | Only these plans can protect `main` in a private repo | |
| [ ] | Your name and mail address in git, on every machine an agent works on | Commits are under your name, and none names an AI. An address GitHub knows as yours, or its `noreply` one, links them to you | `git config user.name`, `user.email` |
| [ ] | A GitHub App for the merge bot, installed on this repo only | It may read and write contents, pull requests and checks. It's the one that may pass the protection of `main`. Until then the bot uses GitHub's own token | Variable `BOT_APP_ID`, secret `BOT_PRIVATE_KEY` |
| [ ] | `RESULTS_KEY`, a long random text | In a GitHub environment named `signing`, open only to `main`. No agent and no branch ever sees it | That environment |
| [ ] | Machines for CI, and for the agents | Free in the public repo. In the private one about 500 merges are far more than the free minutes, and a machine of your own is the cheapest. Never connect your own to the public repo. One of them needs Linux with `/dev/kvm`, for the Android emulator. `build/setup.sh ci` says what's missing | Variable `RUNNER`, the label of your runner |
| [ ] | Two numbers: how many agents at once, and what the whole may cost | 20 to 50 agents. START.md has room for both | The prompt in START.md |

## In the first days

| | What | Good to know | Goes into | Needed for |
| --- | --- | --- | --- | --- |
| [ ] | Protect `main`, as soon as the bot's app and `RESULTS_KEY` are there | After that only the merge bot writes there | | Before many agents run at once |
| [ ] | A key for one open-weight model, with a limit of about $20 | The provider's terms must say that it doesn't train on what it gets. The engine proves itself on 50 real tasks (K18). If it fails, better early | `PRIVATE_MODEL_PROVIDER`, `PRIVATE_MODEL_URL`, `PRIVATE_MODEL_KEY` | Right after G1 |
| [ ] | Have "Wiglaf" looked at by someone who knows trademarks | Wiglaf Software and Wiglaf Pricing already sell to businesses. The name is in one place, so it can still change | | Before you buy domains |
| [ ] | Two domains: one for the app, one for what people make | They must not share cookies. Pay the second for more than 2 years ahead, or the Public Suffix List won't take it later. It wants thousands of users first | `APP_DOMAIN`, `SITES_DOMAIN` | The privacy page |
| [x] | The prices of each plan | Settled on January 1: Free $0, Pro $15, Team $20 a person, Company on request. The limits can still change. Both are in `packages/billing/plans.json`, and section 7.1 shows them. Change both. 300 private messages on Free cost about $0.85 a person | `packages/billing/plans.json` | K03 and K11 in G1, and the website |
| [ ] | What all Free workspaces together may cost in a day | $30 at first. At that, free work waits until the next day | `HOUSE_DAY_LIMIT_USD` | Before strangers |
| [ ] | The lowest age, the company's name and address, and where the data is kept | The terms and the privacy page need them | | L03 |

## For G2: real mail, calendar and chat apps

Start these early. Two of them take weeks, and the first one opens the door for the others.

| | What | Good to know | Goes into |
| --- | --- | --- | --- |
| [ ] | 1. Put the privacy page and the terms online (L03), read by someone who may sign for them | A machine shouldn't sign for you. Google looks at this page, on the same domain as the home page | |
| [ ] | 2. Google: an app for sign-in, mail, calendar and Drive, then its check | Reading mail needs Google's approval, which takes weeks. It also needs a security test by an assessor that Google names, every year, and you pay for it. Until then only a limited number of people can connect, after a warning | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| [ ] | 3. Slack: an app, then the review for its Marketplace | Until it's approved it may read a channel once a minute, 15 messages at a time. That's too slow to be of use | `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_SIGNING_SECRET` |
| [ ] | 4. GitHub: an app for people's repos. Not the merge bot's | | `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` |
| [ ] | 5. Telegram: one bot for everybody, from @BotFather | | `TELEGRAM_BOT_TOKEN` |
| [ ] | 6. Resend, with the domain's mail records | Sign-in links, invitations, receipts, and mail that people send to Wiglaf | `RESEND_KEY`, `RESEND_WEBHOOK_SECRET` |
| [ ] | 7. A model that turns speech into words | The same rule: it doesn't train on what it gets | `SPEECH_MODEL` |

## For a server, from G2 on

| | What | Good to know | Goes into |
| --- | --- | --- | --- |
| [ ] | One server: 8 GB of memory, Linux, with Docker and gVisor | Open ports 80 and 443, and 49160 to 49200 for UDP, which carry the live picture of a computer. F12's `up.sh` checks it | `SERVER_IP` |
| [ ] | Keep a copy of the master key away from the server | Without it every saved sign-in is lost, and no backup brings them back | `VAULT_MASTER_KEY` |
| [ ] | Cloudflare: two R2 buckets, and the Workers Paid plan | The free plan gives 10 minutes of browser a day for everyone together | `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `CF_ACCOUNT_ID`, `CF_API_TOKEN` |
| [ ] | A store at another provider for the nightly copy | It must keep old versions. R2 doesn't | `BACKUP_ENDPOINT`, `BACKUP_ACCESS_KEY_ID`, `BACKUP_SECRET_ACCESS_KEY` |
| [ ] | A place for traces and alarms, a check from outside each minute, and a status page elsewhere | A dead server can't ring. Hosted ones with a free plan are enough at first | `OTLP_ENDPOINT`, `OTLP_HEADERS`, `ALERT_WEBHOOK` |
| [ ] | A few keys for free models, if you like | Only for building and testing. Never for customers | `FREE_MODEL_KEYS` |

## For G3 and G4: computers, phones, desktops

| | What | Good to know | Goes into | Needed for |
| --- | --- | --- | --- | --- |
| [ ] | A Zeish key for this project, and its address | Section 8 lists what Zeish must have before strangers sign up: the kernel update, idle stop, network rules at the start, a list of our machines, and use for each customer | `ZEISH_URL`, `ZEISH_KEY` | G3 |
| [ ] | Browser Use, and later Kernel | Only for sites that need clicks and forms. The rest works without | `BROWSER_USE_KEY`, `KERNEL_KEY` | G3 |
| [ ] | Apple's developer account | Sign in with Apple, the iPhone app, and a signed Mac app. An app that has Google's sign-in must have Apple's too, or one like it | `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET` | G1 for the sign-in, G4 for the app |
| [ ] | Google Play's developer account | Look early at what it asks of new accounts, such as a test with real people first | | G4 |
| [ ] | Expo's account, for notices on phones | | `EXPO_ACCESS_TOKEN` | G4 |
| [ ] | A certificate to sign the Windows app | Without one, Windows warns everyone who opens it | | G4 |

## For G5: companies, and being paid

| | What | Good to know | Goes into |
| --- | --- | --- | --- |
| [ ] | Stripe | The website and the web app sell. The phone app doesn't, and doesn't mention it | `STRIPE_KEY`, `STRIPE_WEBHOOK_SECRET` |
| [ ] | LiveKit, for talking back and forth | Speaking into the box works without it | `LIVEKIT_URL`, `LIVEKIT_KEY`, `LIVEKIT_SECRET` |
| [ ] | Discord: one bot for everybody | | `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY` |
| [ ] | Decide whether WhatsApp is worth it | On January 1, 2027 Meta allows assistants like this one only for numbers in the EEA, Italy, Brazil and Türkiye. Not in India or the US. It also wants a checked business. It's the last thing in G5, and everything works without it | `WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET` |

## Before strangers sign up

| | What | Good to know |
| --- | --- | --- |
| [ ] | Say yes to three machines, with a second Postgres | One server is for the first few hundred people (section 15) |
| [ ] | Look at one backup that came back (H06) | On the real images. It's new ground for Rivet too |
| [ ] | Name who sits at the staff desk (O01) | Someone has to answer reports, stop a workspace and read a tool before all may have it |
| [ ] | Read the answers of H01, the attack on the whole | |
| [ ] | Ask for a place on the Public Suffix List, once thousands of people use the apps they made | Until then the sites worker keeps them apart by itself |
