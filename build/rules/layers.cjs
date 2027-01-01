// Which way imports may go. Packet F01 runs it in CI: depcruise --config build/rules/layers.cjs apps services packages products
const pkg = '^packages/(?!blocks/)([^/]+)/';
const low = '^packages/(protocol|db|tokens|brand|i18n)/';
const designReader = '^(?:packages/tokens/(?:web|phone)/gen\\.ts|packages/tokens/email\\.ts|packages/brand/[^/]+/gen\\.ts)$';
const forbidden = [
    { name: 'no-circles', severity: 'error', comment: 'Two files that need each other are one file, or need a port between them.', from: {}, to: { circular: true } },
    { name: 'blocks-not-sideways', severity: 'error', comment: "Call the other block: ctx.call('docs.create', input).", from: { path: '^packages/blocks/([^/]+)/' }, to: { path: '^packages/blocks/([^/]+)/', pathNot: '^packages/blocks/$1/' } },
    { name: 'packages-not-up', severity: 'error', comment: 'A service never knows a block, a product or an app.', from: { path: pkg, pathNot: '^packages/registry/' }, to: { path: '^(packages/blocks|products|services|apps)/' } },
    { name: 'blocks-not-up', severity: 'error', from: { path: '^packages/blocks/' }, to: { path: '^(products|services|apps)/' } },
    { name: 'services-not-apps', severity: 'error', from: { path: '^services/' }, to: { path: '^apps/' } },
    { name: 'foundation-stays-low', severity: 'error', comment: 'The foundation imports only the foundation.', from: { path: low }, to: { path: '^packages/', pathNot: low } },
    { name: 'front-door-only', severity: 'error', comment: "Import the package, not a file inside it. A few packages have a second door, so that the server never loads React and the web never loads the phone.", from: { path: '^((?:packages/(?:blocks|connectors)|packages|services|apps)/[^/]+|products)/' }, to: { path: '^packages/(blocks/)?[^/]+/(src/)?.+', pathNot: ['^$1/', '^packages/[^/]+/(src/)?index\\.tsx?$', '^packages/connectors/[^/]+/(src/)?index\\.ts$', '^packages/[^/]+/(catalog|web|phone|server|windows|boards|world|suites)/index\\.tsx?$', '^packages/(tokens|brand)/[^/]+\\.css$', '^packages/billing/plans\\.json$', '^packages/blocks/[^/]+/(manifest\\.ts|(web|mobile|mobile/pages)/index\\.tsx?)$'] } },
    { name: 'domain-is-pure', severity: 'error', comment: 'Rules know nothing about the outside. Add a port.', from: { path: '/domain/' }, to: { path: '/(application|adapters|transport|web|mobile)/' } },
    { name: 'domain-no-packages', severity: 'error', comment: 'Only zod, ulid and canonicalize may be used in a rule.', from: { path: '/domain/' }, to: { dependencyTypes: ['npm', 'npm-dev', 'core'], pathNot: 'node_modules/(zod|ulid|canonicalize)/' } },
    { name: 'application-no-adapters', severity: 'error', from: { path: '/application/' }, to: { path: '/(adapters|transport|web|mobile)/' } },
    { name: 'adapters-not-up', severity: 'error', from: { path: '/adapters/' }, to: { path: '/(application|transport|web|mobile)/' } },
    { name: 'no-react-on-the-server', severity: 'error', from: { path: '^(services/|packages/(protocol|db|policy|vault|budget|audit|tools|model-router|screen-maker)/|packages/parts/catalog/|packages/blocks/[^/]+/(manifest|domain|application|adapters))' }, to: { path: 'node_modules/(react|react-dom|react-native)/' } },
    { name: 'only-db-opens-postgres', severity: 'error', comment: 'Use withWorkspace() from packages/db.', from: { pathNot: '^(packages/db|packages/testkit|tests)/' }, to: { path: 'node_modules/(pg|postgres|@neondatabase)/' } },
];
// A drawing comes to a part as its props, never as a file it reads. Only the generated token and brand files read design/.
const designForbidden = [
  { name: 'design-not-for-code', severity: 'error', comment: 'Only generated token and brand files read design/.', from: { path: '^(packages|apps)/', pathNot: designReader }, to: { path: '(^|/)design/' } },
  { name: 'drawn-reads-no-design', severity: 'error', comment: 'A drawing receives its props; it reads no file in design/.', from: { path: '(^|/)drawn\\.tsx$' }, to: { path: '(^|/)design/' } },
];
const options = { tsPreCompilationDeps: true, doNotFollow: { path: 'node_modules' }, exclude: { path: '(^|/)dist/|\\.test\\.tsx?$' }, tsConfig: { fileName: 'tsconfig.json' }, enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'types'] } };
module.exports = { forbidden, designForbidden, options };
