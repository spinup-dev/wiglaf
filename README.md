# Wiglaf: the plan

Everything a swarm of agents needs to build Wiglaf, and nothing it has to guess.

| Open | For |
| --- | --- |
| **START.md** | How to start the swarm: five steps for you, one prompt to paste |
| **SPEC.md** | What it is, how it fits together, and 513 rules, each with its own check |
| **design/screens/** | 112 screens in dark and light, as pages and pictures. The app has to match them |
| **HUMAN.md** | What only you can do, in the order it's needed |
| AGENTS.md, .claude/skills/writing-code/ | How agents work and write code here. Your two guides are in the skill |
| contracts/ | The database, the agents' own tables, every shared shape, door and command, and the cases of the shared suites. They only grow |
| design/ | Also the colors, sizes, corners and icons, the logo and the helpers, and the sample company that every screen shows |
| build/ | 177 pieces of work with 972 tests, the exact versions, and the scripts that hand out work and keep score |
| deploy/ | One server, ready to fill in |
| packages/billing/plans.json | The price and the limits of each plan. It's the only place for them |
| CHANGES.md | What changed on the way, and what was left out, with reasons |

`spec/` holds SPEC.md in parts. After a change there: `cat spec/*.md > SPEC.md && node build/validate.mjs`. It says what no longer fits, and writes `build/tests.json` and `build/SCREENS.md` again.
