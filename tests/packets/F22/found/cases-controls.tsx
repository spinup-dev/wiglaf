import { type ReactElement, useEffect, useRef, useState } from 'react';
import {
  AppIcon,
  Button,
  type ButtonProps,
  Check,
  Chip,
  Company,
  Face,
  Field,
  Person,
  Picture,
  Segments,
  Switch,
} from '../../../../packages/ui-web/controls/index.ts';

const tell = (what: string): void => {
  window.told.push(what);
};

/** A parent that hears news 50 times a second, as a page with a live helper does. */
const TypingCase = () => {
  const [value, setValue] = useState('');
  const [beats, setBeats] = useState(0);
  useEffect(() => {
    const beat = setInterval(() => setBeats((was) => was + 1), 20);
    return () => clearInterval(beat);
  }, []);
  return (
    <div data-beats={beats}>
      <Field label="Name" value={value} onChange={setValue} error={value.includes('!') ? `No ! at ${beats}` : ''} />
      <Field label="Note" lines={3} onChange={(next) => tell(next)} />
      <Button label="Fill it" onPress={() => setValue('Meera')} />
      <output>{value}</output>
    </div>
  );
};

const ErrorCase = () => {
  const [error, setError] = useState('');
  const [value, setValue] = useState('1,40,000');
  return (
    <div className="overflow-hidden" data-box>
      <Field
        label="Budget"
        kind="number"
        hint="In rupees"
        value={value}
        error={error}
        onChange={(next) => {
          setValue(next);
          setError('');
        }}
        onBlur={() => setError(value === '0' ? 'It has to be more than 0' : '')}
      />
      <output>{value}</output>
    </div>
  );
};

const SecretCase = () => {
  const [value, setValue] = useState('');
  return <Field label="The key" kind="secret" value={value} onChange={setValue} />;
};

const SendCase = () => {
  const [state, setState] = useState<NonNullable<ButtonProps['state']>>('ready');
  const [isThere, setIsThere] = useState(true);
  return (
    <div>
      {isThere ? (
        <Button
          label="Send to 3 people"
          kind="yes"
          state={state}
          onPress={() => {
            tell('sent');
            setState('working');
          }}
        />
      ) : null}
      <button type="button" id="done" onClick={() => setState('done')}>
        done
      </button>
      <button type="button" id="ready" onClick={() => setState('ready')}>
        ready
      </button>
      <button type="button" id="gone" onClick={() => setIsThere((was) => !was)}>
        gone
      </button>
    </div>
  );
};

const VIEWS = {
  files: [
    { id: 'all', label: 'Everything' },
    { id: 'docs', label: 'Documents' },
    { id: 'sheets', label: 'Sheets' },
  ],
  memory: [
    { id: 'known', label: 'Everything it knows' },
    { id: 'guesses', label: 'Guesses' },
  ],
};
/** Two pages with a bar in the same place, so React keeps the bar and changes what's in it. */
const TwoPagesCase = () => {
  const [page, setPage] = useState<keyof typeof VIEWS>('files');
  const [value, setValue] = useState('all');
  return (
    <div>
      <Segments label="Views" items={VIEWS[page]} value={value} onChange={setValue} />
      <button
        type="button"
        id="next"
        onClick={() => {
          setPage('memory');
          setValue('known');
        }}
      >
        next page
      </button>
    </div>
  );
};

const ChoicesCase = () => {
  const [view, setView] = useState('all');
  const [isOn, setIsOn] = useState(false);
  const [isTicked, setIsTicked] = useState(false);
  const [isChosen, setIsChosen] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  // Check takes no id, so the one who writes the words beside it gives the box its own.
  useEffect(() => row.current?.querySelector('input')?.setAttribute('id', 'tick'), []);
  return (
    <div className="flex flex-col items-start gap-20 p-20">
      <Segments label="Kinds of files" items={VIEWS.files} value={view} onChange={setView} />
      <span>Ask before sending</span>
      <Switch label="Ask before sending" value={isOn} onChange={setIsOn} />
      <div ref={row} className="flex gap-8">
        <Check label="Send the number along" value={isTicked} onChange={setIsTicked} />
        <label htmlFor="tick" id="words">
          Send the number along
        </label>
      </div>
      <Chip label="Only mine" isChosen={isChosen} onPress={() => setIsChosen(!isChosen)} />
    </div>
  );
};

const GONE = '/gone/nobody.png';
const THERE = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';
const PicturesCase = () => {
  const [source, setSource] = useState(GONE);
  return (
    <div className="flex gap-20 p-20">
      <div id="who">
        <Person name="Dev Shah" picture={GONE} />
        <Company name="Lantern Events" picture={GONE} />
      </div>
      <AppIcon service="nobody" icon={GONE} label="Nobody" />
      <Picture source={source} alt="The hall" failedLabel="It didn’t open" />
      <button type="button" id="again" onClick={() => setSource(THERE)}>
        again
      </button>
    </div>
  );
};

const SeenCase = () => (
  <div>
    <div id="top" className="h-60">
      <Face trade="web" state="working" helper="scout" />
      <Button label="Send" state="working" />
    </div>
    <div style={{ height: 4000 }} />
  </div>
);

const LongCase = () => (
  <div className="flex flex-col items-start gap-10 p-10" lang="hi">
    <Button label="तीन लोगों को भेज दीजिए" kind="yes" icon="share" />
    <Chip label="सिर्फ़ ₹20,000 से ज़्यादा वाले दिखाइए" onPress={() => tell('chip')} />
    <Field label="आपका पूरा नाम" hint="जैसा आपके पहचान पत्र पर लिखा है" value="ट्रूर्कीं ह्ष्ट्रैं" className="w-full" />
  </div>
);

export const controlCases: Record<string, () => ReactElement> = {
  typing: TypingCase,
  error: ErrorCase,
  secret: SecretCase,
  send: SendCase,
  'two-pages': TwoPagesCase,
  choices: ChoicesCase,
  pictures: PicturesCase,
  seen: SeenCase,
  long: LongCase,
};
