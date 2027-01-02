import { ContractFields } from './contract-fields.ts';

/** These tell how the story is used, or what never happened. None of it is anything the product keeps. */
const ABOUT_THE_STORY = new Set(['rules', 'screens', 'whatIf', 'landing', 'theDay']);

/** Where the product keeps what the story calls something else, as "type.field" or "table.column". '' is the whole section.
 *  A word that isn't here has to be a field of the contracts by its own name. */
const HOMES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  workspace: { city: 'CalendarEvent.place', money: 'Line.currency', weekday: 'DayItem.from' },
  people: { letter: 'Member.name' },
  vendors: { '': 'RecordRow.values', venue: 'CalendarEvent.place' },
  helpers: { color: 'Helper.trade' },
  launch: {
    '': 'CalendarEvent.title',
    date: 'CalendarEvent.from',
    weekday: 'CalendarEvent.from',
    guestsToldCaterer: 'MemoryItem.content',
    vegetarian: 'RecordRow.values',
    daysAway: 'CalendarEvent.from',
  },
  tasks: {
    header: 'TaskCounts.open',
    badge: 'TaskCounts.needYou',
    every: 'Task.repeats',
    narrowedTo: 'TaskStep.found',
    suggested: 'Task.suggestion',
    planned: 'Watch.nextRunAt',
    yours: 'Task.dueAt',
    mostADay: 'Settings.suggestTasks',
  },
  approval: { others: 'Approval.status' },
  badges: { '': 'RecordRow.values' },
  venues: { '': 'RecordRow.values', eveningBefore: 'RecordRow.values' },
  venueRules: {
    '': 'MemoryItem.content',
    deposit: 'RecordRow.values',
    depositAmount: 'RecordRow.values',
    visit: 'CalendarEvent.from',
  },
  budget: {
    taxIncluded: 'Channel.instructions',
    flowers: 'RecordRow.values',
    onlyOver: 'RecordQuery.where',
    forThePicture: 'RecordRow.values',
  },
  menu: {
    '': 'RecordRow.values',
    buffet: 'RecordRow.values',
    served: 'RecordRow.values',
    spareOption: 'RecordRow.values',
    cateringSetUpBy: 'MemoryItem.content',
  },
  mail: { shownFrom: 'MailLine.at' },
  channel: { others: 'Channel.name', votes: 'ChatMessage.reactions', remembers: 'MemoryItem.content' },
  files: {
    heading: 'DocOp.blocks',
    headline: 'DocOp.blocks',
    food: 'RecordRow.values',
    shorterTo: 'ProposedChange.after',
    ideas: 'NodeOp.node',
    zoom: 'NodeOp.node',
    sizeMm: 'NodeOp.node',
    edgeMm: 'NodeOp.node',
    font: 'NodeOp.node',
    leftMm: 'NodeOp.node',
    topMm: 'NodeOp.node',
    front: 'NodeOp.node',
    layers: 'NodeOp.node',
    colors: 'NodeOp.node',
    missing: 'ArtifactComment.body',
    quill: 'ArtifactComment.body',
    music: 'NodeOp.node',
    other: 'NodeOp.node',
  },
  customers: { '': 'RecordRow.values' },
  customerDetail: {
    '': 'RecordRow.values',
    hiddenFromHelpers: 'Field.agentAccess',
    kaveri: 'RecordRow.values',
    siteVisit: 'RecordRow.values',
    contract: 'Artifact.title',
    whatMatters: 'MemoryItem.content',
    proposal: 'ActEffect.changes',
    tamarind: 'RecordRow.values',
    sundial: 'RecordRow.values',
    orchard: 'RecordRow.values',
    board: 'RecordQuery.groupBy',
  },
  invoices: {
    '': 'RecordRow.values',
    paysAfterACall: 'MemoryItem.content',
    remindersBy: 'Workflow.trigger',
    thirtyDaysOn: 'RecordRow.values',
  },
  week: { '': 'DayItem.from' },
  runsByItself: { '': 'Watch.words' },
  connections: {
    gmail: 'Connection.provider',
    readAgo: 'Connection.lastUsedAt',
    usedAgo: 'Connection.lastUsedAt',
    telegram: 'ChatApp.telegram',
  },
  signUpsADay: { '': 'RecordRow.values' },
  badAddresses: { yesterday: 'RecordRow.values' },
  computers: {
    processor: 'MachineLoad.cpuShare',
    timeline: 'ComputerStep.line',
    tree: 'ComputerFile.path',
    diff: 'TileFrame.hunk',
    older: 'CodeChange.checks',
    build: 'TerminalPiece.text',
    sameLines: 'TileFrame.hunk',
    preview: 'RunningThing.port',
    linesShown: 'TileFrame.hunk',
    old: 'TileFrame.hunk',
  },
  inbox: { '': 'MailLine.needsAnswer', otherMails: 'MailLine.needsAnswer' },
  channels: { vendors: 'Channel.name' },
  sales: {
    '': 'RecordRow.values',
    weekStarts: 'RecordRow.values',
    revenueLakh: 'RecordRow.values',
    lastWeek: 'RecordRow.values',
    revenue: 'RecordRow.values',
    average: 'RecordRow.values',
    weekBefore: 'RecordRow.values',
    noDate: 'RecordRow.values',
  },
  signUpDays: { broken: 'RecordRow.values' },
  signUpsLastHour: { fiveMinutes: 'RecordRow.values', sawAnError: 'RecordRow.values' },
  workflows: { sameAs: 'Workflow.id', ran: 'Workflow.timesRun', firm: 'WorkflowStep.howItSounds' },
  watches: { every: 'Watch.words', under: 'Watch.condition' },
  ranToday: { '': 'Watch.lastRunAt' },
  marketplace: { forThisWeek: 'CatalogItem.line' },
  toolsPage: { offForTheTeam: 'Company.rules', turnedOnLater: 'LogLine.what' },
  plans: { same: 'Billing.plan' },
  billing: { withKabir: 'Billing.monthUsd', trying: 'Billing.trial' },
  companySettings: {
    provedOn: 'Company.verifiedAt',
    missing: 'Company.directory',
    whenSomeoneLeaves: 'Company.leaverChats',
    gone: 'Company.keep',
  },
  memory: { was: 'MemoryItem.content', scout: 'MemoryItem.helperId' },
  helperPage: { week: 'HelperRun.line' },
  takeover: { lasted: 'Takeover.expiresAt', most: 'Takeover.expiresAt', tellScout: 'Takeover.reason' },
  devices: { passkeys: 'Device.kind' },
  settings: { evening: 'Settings.dayEnd', deletedWithin: 'Company.keep' },
  mac: { '': 'Computer.allowed', shortcut: 'Device.kind', menuBar: 'Device.kind' },
  extension: { lentAgo: 'ToExtension.type', form: 'ToExtension.args' },
  chat: { did: 'MessagePart.seconds', spoken: 'MessagePart.text', waitsOffline: 'MessagePart.text' },
  live: {
    also: 'LiveScreen.parts',
    dev: 'LiveScreen.parts',
    nudges: 'MailDraft.body',
    alarm: 'LiveScreen.title',
    night: 'LiveScreen.parts',
    tomorrow: 'ScreenPart.label',
    cab: 'LiveScreen.parts',
    meets: 'LiveScreen.line',
    anuWrote: 'LiveScreen.madeFrom',
  },
};

/** 'siteVisit' is a word of the story's own. 'Kaveri Textiles', 'Mon 4' and 'forms/signup.ts' are things it tells of. */
const IS_WORD = /^[a-z][A-Za-z0-9]*$/;
const wordsUnder = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(wordsUnder);
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, one]) => [...(IS_WORD.test(key) ? [key] : []), ...wordsUnder(one)]);
};

/** Each word of the story that the product has no place for. */
export const homelessWords = (
  story: Readonly<Record<string, unknown>>,
  contracts: Readonly<Record<string, string>>,
): string[] => {
  const fields = new ContractFields(contracts);
  const hasHome = (home: string | undefined, word: string): boolean =>
    home === undefined ? fields.know(word) : fields.have(home);
  return Object.entries(story)
    .filter(([section]) => !ABOUT_THE_STORY.has(section))
    .flatMap(([section, value]) => {
      const homes = Object.hasOwn(HOMES, section) ? HOMES[section] : undefined;
      const inside = [...new Set(wordsUnder(value))].filter((word) => !hasHome(homes?.[word], word));
      const whole = hasHome(homes?.[''], section) ? [] : [section];
      return [...whole, ...inside.map((word) => `${section}.${word}`)];
    })
    .map((word) => `design/story.json: no field of the contracts can hold "${word}"`);
};
