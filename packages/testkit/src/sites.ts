import type { Artifact, ArtifactId, Exporter, Sites } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { encode, fail, NOW, ok, okVoid } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { YesOnce } from './once.ts';
import { APPROVAL, APPROVAL_B } from './samples.ts';

export const fakeSites = (): Sites => {
  const live = new Map<ArtifactId, string>();
  const yeses = new YesOnce();
  const urlOf = (slug: string): string => `https://sites.fake/${slug}`;
  return {
    publish: async ({ approvalId, ...act }) => {
      const taken = [...live].some(([id, slug]) => slug === act.slug && id !== act.id);
      if (taken) return fail('SLUG_TAKEN', act.slug);
      const claimed = yeses.claim(approvalId, act);
      if (!claimed.ok) return claimed;
      // Asked again after it was taken down: the yes put it online once already.
      if (claimed.value === 'again' && live.get(act.id) !== act.slug) {
        return fail('APPROVAL_ALREADY_DECIDED', 'the yes was used');
      }
      live.set(act.id, act.slug);
      return ok({ url: urlOf(act.slug) });
    },
    takeDown: async (id) => (live.delete(id) ? okVoid() : fail('NOT_FOUND', `${id} is not online`)),
  };
};

export const sitesSuite: PortSuite<Sites> = async (make) => {
  const sites = await make();
  const act = {
    id: 'art-site' as ArtifactId,
    version: 1,
    slug: 'lantern',
    for: 'public',
    approvalId: APPROVAL,
  } as const;
  const published = expectOk(await sites.publish(act), 'Sites.publish');
  assert(published.url.length > 0, 'Sites.publish must return a url');
  assert(!(await sites.publish({ ...act, version: 2 })).ok, 'Sites.publish must refuse a yes for another version');
  const other = { ...act, id: 'art-other' as ArtifactId, approvalId: APPROVAL_B };
  expectErr(await sites.publish(other), 'SLUG_TAKEN', 'Sites.publish under a name that is taken');
  expectOk(await sites.takeDown(act.id), 'Sites.takeDown');
};

const sampleArtifact = (): Artifact => ({
  id: 'art-1' as ArtifactId,
  kind: 'doc',
  title: 'Fake doc',
  hash: '0'.repeat(64),
  version: 1,
  privacy: 'private_no_train',
  madeBy: 'fake',
  pinned: false,
  updatedAt: NOW,
});

export const fakeExporter = (): Exporter => ({
  as: 'docx',
  kinds: ['doc'],
  write: async (file, body) =>
    file.kind === 'doc' ? ok(body.slice()) : fail('BAD_INPUT', `a ${file.kind} can't become a docx`),
  read: async (body) => ok(body.slice()),
});

export const exporterSuite: PortSuite<Exporter> = async (make) => {
  const exporter = await make();
  assert(exporter.as.length > 0, 'Exporter.as must name a format');
  const [kind] = exporter.kinds;
  if (!kind) throw new Error('Exporter.kinds must name kinds');
  const written = expectOk(await exporter.write({ ...sampleArtifact(), kind }, encode('hello')), 'Exporter.write');
  assert(written.length > 0, 'Exporter.write must return bytes');
  if (exporter.read) expectOk(await exporter.read(written), 'Exporter.read');
};
