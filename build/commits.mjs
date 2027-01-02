// Who made a commit, and what it says. No commit names an AI as its author or co-author, in any field or line. AGENTS.md, rule 11.
//   node build/commits.mjs who                 is this machine's git name a person's, or the merge bot's?
//   node build/commits.mjs message <file>      one message. build/hooks/commit-msg runs it before each commit
//   node build/commits.mjs text <file>         the title and text of a pull request
//   node build/commits.mjs range [base]        every commit since base (origin/main), or every one there is with --all. The gate and the merge bot run it
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e9 });

const TOOLS = String.raw`claude|anthropic|chatgpt|gpt-?\d|openai|codex|copilot|gemini|deepseek|kimi|qwen|grok|opencode|openhands|aider|windsurf|llm|language model|ai|(?:coding |ai )?agents?|assistant`;
/** Ordinary words too, so these count only with a capital. */
const WORDS = String.raw`Cursor|Devin|Jules|Amp|Cline|Kiro|Junie|Replit|Lovable|Factory|Droid`;
const MADE = String.raw`(?:co-?\s?)?(?:committed|pair[- ]programmed|authored|written|generated|created|made|built|coded|drafted|produced|assisted|reviewed|signed[- ]off|paired|developed|implemented)[- ](?:by|with|using|via|from)`;
const ATTRIBUTION = new RegExp(String.raw`\b(?:${MADE}\b|author\s*:)([^.\n]{0,40})`, 'i');
const TOOL_WORD = new RegExp(String.raw`\b(?:${WORDS}|${WORDS.toUpperCase()})\b`);
const LINES = [
  [/^[\s>*_#-]*co[-_]?\s?author(?:ed[-_ ]?by|s)?\s*:|^[\s>*_#-]*co[-_]?\s?authored[-_ ]?by\b/i, 'a co-author line. A commit has one author, a person'],
  [new RegExp(String.raw`\b(?:${MADE}\b|author\s*:)[^.\n]{0,40}?\b(?:${TOOLS})\b`, 'i'), 'an AI named as the one who made it'],
  [/^[\s>*_#-]*(?:claude|codex|copilot|cursor|gemini|devin|ai|agent|assistant)[- ](?:session|author|agent|model|code|task|by|link|id)\b[^:\n]*:/i, 'a line that an AI tool adds'],
  [/\b(?:claude\.ai|claude\.com\/claude-code|chatgpt\.com|cursor\.com|devin\.ai|jules\.google|ampcode\.com|opencode\.ai)\b/i, 'a link to an AI tool'],
  [/\u{1F916}/u, 'the robot sign that AI tools add'],
];
const NAME = new RegExp(String.raw`^claude$|^(?:sub)?agent[-_ ]*\d*$|^claude[- _](?:\d+|code|bot|ai|agent|opus|sonnet|haiku|fable)\b|\b(?:${TOOLS.replace('claude|', '')})\b|^(?:cursor|devin|jules|amp|cline|kiro|junie)(?:$|[- _]?(?:ai|agent|bot|cli))`, 'i');
const MAIL = /@(?:[\w-]+\.)*(?:anthropic|openai|claude|cursor|devin|cognition|x|deepseek|ampcode|opencode|aider|windsurf|factory)\.(?:com|ai|sh|chat)$|copilot|devin-ai|google-labs-jules|(?:^|[+.-])(?:claude|codex|cursoragent)(?:\[bot\])?@/i;

/** Under this line `git commit --verbose` shows the change itself, and takes it off again. Only its own two lines together count. */
const CUT = /^. -{6,} >8 -{6,}\n. Do not modify or remove the line above\.$/m;
/** A dash that only looks like one, and a space that isn't one, hide nothing. */
const plain = (text) => text.normalize('NFKC').replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u00A0\u2000-\u200A\u202F]/g, ' ');
/** What's wrong with a message, or with the text of a pull request. */
export const textFaults = (text) => plain(text).split('\n').flatMap((line) => {
  const signed = /^\s*(?:signed-off-by|author|committed-by):\s*(.+?)\s*<([^>]+)>\s*$/i.exec(line);
  if (signed && (PERSON.test(signed[1]) || /^Claude \p{Lu}\p{Ll}+$/u.test(signed[1])) &&
      !nameFaults('author', signed[1], signed[2]).length) return [];
  const prose = line.replace(/\bby the (?:agent|assistant)\b/g, 'by the product').replace(/^Agent id:/, 'Identifier:');
  const hit = LINES.find(([pattern]) => pattern.test(prose));
  if (!hit && TOOL_WORD.test(ATTRIBUTION.exec(prose)?.[1] ?? '')) return ['An AI is named as the one who made it.'];
  return hit ? [`"${line.trim().slice(0, 80)}" is ${hit[1]}.`] : [];
});
/** Kimi and Ai are first names too. With a family name that isn't a version or a tool, it's a person. */
const PERSON = /^(?:Kimi|Ai) (?!(?:K\d|CLI|Code|Agent|Bot|Assistant|Coder|Model|Researcher)\b)\p{Lu}\p{Ll}+$/u;
/** What's wrong with an author or a committer. */
export const nameFaults = (role, name, mail) => (!name || !mail ? [`There's no ${role}. Set git's user.name and user.email to the person's.`]
  : (NAME.test(name) && !PERSON.test(name)) || MAIL.test(mail) ? [`The ${role} is "${name}", which is an AI's name or address. It has to be the person who started you: git config user.name and user.email.`] : []);
export const identityFaults = () => ['AUTHOR', 'COMMITTER'].flatMap((who) => {
  let ident = '';
  try { ident = git('var', `GIT_${who}_IDENT`); } catch { /* nobody is set */ }
  const [, name, mail] = /^(.*) <(.*)> /.exec(ident) ?? [];
  return nameFaults(who.toLowerCase(), name, mail);
});
export const rangeFaults = (...revisions) => git('log', '-z', '--format=%h%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B', ...revisions).split('\0').filter(Boolean).flatMap((one) => {
  const [id, author, authorMail, committer, committerMail, ...body] = one.split('\x1f');
  return [...nameFaults('author', author, authorMail), ...nameFaults('committer', committer, committerMail), ...textFaults(body.join('\x1f'))].map((f) => `${id}: ${f}`);
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , action, what] = process.argv;
  const run = {
    who: identityFaults,
    message: () => [...identityFaults(), ...textFaults(readFileSync(what, 'utf8').split(CUT)[0])],
    text: () => textFaults(readFileSync(what, 'utf8')),
    range: () => rangeFaults(what === '--all' ? '--all' : `${what ?? 'origin/main'}..HEAD`),
  }[action];
  if (!run) { console.error('who, message <file>, text <file>, or range [base | --all]'); process.exit(2); }
  const faults = run();
  if (faults.length) console.error(`NO. No commit names an AI as its author or co-author.\n- ${faults.join('\n- ')}`);
  process.exit(faults.length ? 1 : 0);
}
