<img src="design/brand/icon-180.png" width="72" alt="">

# Wiglaf

A crew of AI helpers that works while you don't. You watch them live, and nothing leaves without your yes.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="design/screens/web/dark/Main.png">
  <img src="design/screens/web/light/Main.png" alt="Today in Wiglaf: the chat, and the helpers at work in their live windows">
</picture>

> **Where it stands:** the plan, the drawings and the workshop are done: agents can take a job, and what passes every check merges by itself. The product has just begun, so the pictures here are still designs. `node build/next.mjs` says what's next.

## What it does

- **One chat for everything.** You talk to Wiglaf all day. Long work becomes a task, and comes back when it's done.
- **Helpers you can watch.** Each has a live window on the page, the sheet or the code it's working on. Take control when you like, and hand it back.
- **Your yes.** Mail, messages and payments wait for you, on a card that shows exactly what goes out.
- **Channels** for a subject or a group, with their own files, instructions and memory.
- **Things it makes:** documents, sheets, slides, designs, small apps and code, which you can change together.
- **Screens that fit the moment.** Before a call you see that client. When something breaks, you see what broke.
- **Where you are:** web, iPhone, Android and desktop, plus Telegram, Slack and mail. In English and Hindi, dark and light.

It's made for a person or a small team with too many small jobs, and many customers share one service from the first day.

<table>
  <tr>
    <td><img src="design/screens/phone/light/PhoneToday.png" width="220" alt="Today on the phone"></td>
    <td><img src="design/screens/phone/light/PhoneApproval.png" width="220" alt="Saying yes or no on the phone"></td>
    <td><img src="design/screens/phone/dark/PhoneLive.png" width="220" alt="Watching a helper on the phone, in the dark theme"></td>
  </tr>
</table>

## How it's built

| Part | With |
| --- | --- |
| Web | React 19, Vite, TanStack, Tailwind 4, shadcn/ui on Base UI, assistant-ui |
| Phone and desktop | Expo with HeroUI Native, and Tauri 2 |
| Server | TypeScript, Hono, Better Auth, Postgres 18 through Drizzle |
| Agents | Rivet with Pi Durable. Each has its own small database, sleeps for free, and carries on after a crash |
| Models | Open-weight models through Bifrost, or your own key |
| Computers | [Zeish](https://zei.sh) |
| Programs on your own machine | Rust |

The exact versions are in `build/stack.json`. Section 3 of [SPEC.md](SPEC.md) shows how the parts fit together.

## What's in this repo

| Folder | What |
| --- | --- |
| `apps/` `services/` `packages/` `crates/` `products/` | The product. So far `packages/tokens` (every color, size, icon and time), `packages/brand` (the name and the characters), `packages/ui-web` (the first part, a button) and the prices |
| `contracts/` | The database, and every shape that the parts share. They only grow |
| `design/` | The look: [112 screens](build/SCREENS.md) in dark and light, each as a page and a picture, 42 parts in every state (`design/parts/`), [48 movements](build/MOTIONS.md) to play in `design/motion/index.html`, colors, icons and the logo. The app has to match them, and a program measures it |
| `tests/` | The tests of each piece of work, and `tests/visual/`, which holds the app against the drawings |
| `tools/` `.github/` | The checks, `pnpm gate` and `pnpm gen`, and the bot that merges |
| `deploy/` | One server, ready to fill in |
| `build/` | The work in 181 pieces, its 1,140 tests, and the scripts that hand it out and keep score |

### The plan

| Open | For |
| --- | --- |
| [SPEC.md](SPEC.md) | What Wiglaf does and how, in 524 rules with a check each. Its parts are in `spec/` |
| [START.md](START.md) | How the build starts, and how it runs by itself |
| [HUMAN.md](HUMAN.md) | What only a person can do, in the order it's needed |
| [CHANGES.md](CHANGES.md) | What changed on the way, and why |

## Working on it

Read [AGENTS.md](AGENTS.md) first. It's for people too. How code is written here is in [.claude/skills/writing-code](.claude/skills/writing-code/SKILL.md).

```
git clone https://github.com/spinup-dev/wiglaf.git && cd wiglaf
git config core.hooksPath build/hooks    # checks each commit's author and message
build/setup.sh                           # says what your machine lacks. It installs nothing
pnpm install                             # the packages, at their exact versions
pnpm gate                                # every check, in a few seconds
node build/next.mjs                      # what can be worked on now
```

After a change in `spec/`, run `cat spec/*.md > SPEC.md && node build/validate.mjs`. It says what no longer fits.
