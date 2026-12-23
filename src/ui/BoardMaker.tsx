import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BoardGenerator, planBoard, rerollCategory, type BoardPlan, type PlanSlot, type TaskInfo } from '../ai/generate';
import { listModels, pickDefaultModel, type AiSettings } from '../ai/openai';
import { AUDIENCE_LABELS, type Audience, type GenOptions, type Theme } from '../ai/prompts';
import type { Board } from '../engine/types';
import { IconAlert, IconCheck, IconDice, IconGift, IconPencil, IconSearch, IconWrench } from './decor';

type Step = 'options' | 'planning' | 'plan' | 'writing' | 'failed';

export function AiConnection({
  settings,
  onChange,
}: {
  settings: AiSettings;
  onChange: (s: AiSettings) => void;
}) {
  const [keyDraft, setKeyDraft] = useState(settings.apiKey);
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [error, setError] = useState('');

  async function connect(key = keyDraft.trim()) {
    if (!key) return;
    setStatus('checking');
    setError('');
    try {
      const ids = await listModels(key);
      if (ids.length === 0) throw new Error('This key has no chat models available.');
      setModels(ids);
      const model = ids.includes(settings.model) ? settings.model : pickDefaultModel(ids);
      onChange({ apiKey: key, model });
      setStatus('ok');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  // Reconnect automatically if a key was saved earlier.
  useEffect(() => {
    if (settings.apiKey) void connect(settings.apiKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="ai-connection">
      <label className="field">
        <span>OpenAI API key</span>
        <div className="row">
          <input
            type="password"
            autoComplete="off"
            value={keyDraft}
            placeholder="sk-…"
            onChange={(e) => setKeyDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && connect()}
          />
          <button className="btn" onClick={() => connect()} disabled={!keyDraft.trim() || status === 'checking'}>
            {status === 'checking' ? 'Connecting…' : status === 'ok' ? 'Reconnect' : 'Connect'}
          </button>
          {settings.apiKey && (
            <button
              className="btn btn-quiet"
              onClick={() => {
                setKeyDraft('');
                setModels([]);
                setStatus('idle');
                onChange({ apiKey: '', model: settings.model });
              }}
            >
              Forget key
            </button>
          )}
        </div>
      </label>
      {status === 'ok' && (
        <label className="field">
          <span>Model</span>
          <select value={settings.model} onChange={(e) => onChange({ ...settings, model: e.target.value })}>
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="hint">
        {status === 'ok' && <span className="ok-text">Connected. </span>}
        {status === 'error' && <span className="error">{error} </span>}
        It stays on this computer and is only ever sent to OpenAI.
      </p>
    </div>
  );
}

const TASK_ICONS: Record<TaskInfo['status'], ReactNode> = {
  waiting: <span className="dot" />,
  writing: <IconPencil size={15} />,
  checking: <IconSearch size={15} />,
  fixing: <IconWrench size={15} />,
  done: <IconGift size={15} />,
  error: <IconAlert size={15} />,
};

const STATUS_TEXT: Record<TaskInfo['status'], string> = {
  waiting: 'Waiting its turn',
  writing: 'Writing the clues…',
  checking: 'Checking it twice…',
  fixing: 'Fixing a dodgy clue…',
  done: 'Wrapped',
  error: 'Failed',
};

export function BoardMaker({
  settings,
  options,
  onOptions,
  onBoard,
}: {
  settings: AiSettings;
  options: GenOptions;
  onOptions: (o: GenOptions) => void;
  onBoard: (b: Board) => void;
}) {
  const [step, setStep] = useState<Step>('options');
  const [plan, setPlan] = useState<BoardPlan | null>(null);
  const [error, setError] = useState('');
  const [rolling, setRolling] = useState<string | null>(null);
  const [tasks, setTasks] = useState<TaskInfo[]>([]);
  const [polishing, setPolishing] = useState(false);
  const [finished, setFinished] = useState(false);
  const generator = useRef<BoardGenerator | null>(null);
  const abort = useRef<AbortController | null>(null);
  const ready = !!settings.apiKey && !!settings.model;

  // Warn before closing the page mid-generation.
  useEffect(() => {
    if (step !== 'writing') return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [step]);

  useEffect(() => () => abort.current?.abort(), []);

  const set = (patch: Partial<GenOptions>) => onOptions({ ...options, ...patch });

  async function makePlan() {
    setError('');
    setFinished(false);
    setStep('planning');
    abort.current = new AbortController();
    try {
      setPlan(await planBoard(settings, options, abort.current.signal));
      setStep('plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStep('options');
    }
  }

  async function reroll(slot: PlanSlot, key: string) {
    if (!plan) return;
    setRolling(key);
    setError('');
    try {
      const fresh = await rerollCategory(settings, options, plan, slot);
      const next = structuredClone(plan);
      if (slot === 'final' || slot === 'tiebreaker') next[slot] = fresh;
      else next.rounds[slot.round][slot.index] = fresh;
      setPlan(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRolling(null);
    }
  }

  function editTitle(slot: PlanSlot, title: string) {
    if (!plan) return;
    const next = structuredClone(plan);
    const target = slot === 'final' || slot === 'tiebreaker' ? next[slot] : next.rounds[slot.round][slot.index];
    target.title = title;
    target.description = '';
    setPlan(next);
  }

  async function write() {
    if (!plan) return;
    setError('');
    setStep('writing');
    abort.current = new AbortController();
    const signal = abort.current.signal;
    if (!generator.current) generator.current = new BoardGenerator(settings, options, plan, setTasks);
    setTasks(generator.current.tasks.map((t) => ({ ...t })));
    try {
      const allDone = await generator.current.run(signal);
      if (signal.aborted) return;
      if (!allDone) {
        setStep('failed');
        return;
      }
      setPolishing(true);
      await generator.current.removeDuplicates(signal);
      if (signal.aborted) return;
      onBoard(generator.current.assemble());
      setFinished(true);
      generator.current = null;
      setStep('options');
      setPlan(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStep('failed');
    } finally {
      setPolishing(false);
    }
  }

  function cancel() {
    abort.current?.abort();
    generator.current = null;
    setStep('plan');
  }

  if (step === 'options' || step === 'planning') {
    return (
      <div className="board-maker">
        {finished && (
          <p className="ok-banner">
            <IconCheck /> All wrapped! Every clue was written and checked out of sight.
          </p>
        )}
        <div className="grid-2">
          <label className="field">
            <span>Theme</span>
            <select value={options.theme} onChange={(e) => set({ theme: e.target.value as Theme })}>
              <option value="christmas">All Christmas</option>
              <option value="mostly-christmas">Mostly Christmas, some general trivia</option>
              <option value="custom">Something else…</option>
            </select>
          </label>
          <label className="field">
            <span>Players</span>
            <select value={options.audience} onChange={(e) => set({ audience: e.target.value as Audience })}>
              {Object.entries(AUDIENCE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {options.theme === 'custom' && (
            <label className="field span-2">
              <span>Describe the theme</span>
              <input
                value={options.customTheme}
                placeholder="e.g. Christmas, plus 80s and 90s pop culture"
                onChange={(e) => set({ customTheme: e.target.value })}
              />
            </label>
          )}
          <label className="field">
            <span>Game length</span>
            <select value={options.rounds} onChange={(e) => set({ rounds: Number(e.target.value) as 1 | 2 })}>
              <option value={2}>Full game: 2 rounds + Final (about 60–90 min)</option>
              <option value={1}>Short game: 1 round + Final (about 30–45 min)</option>
            </select>
          </label>
        </div>
        <details className="more-options" open={!!(options.categoryIdeas || options.avoid || options.notes) || undefined}>
          <summary>More options</summary>
          <div className="grid-2">
            <label className="field">
              <span>Category ideas</span>
              <input
                value={options.categoryIdeas}
                placeholder="e.g. Christmas movies, Elf on the Shelf"
                onChange={(e) => set({ categoryIdeas: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Topics to avoid</span>
              <input value={options.avoid} placeholder="e.g. religion, sports" onChange={(e) => set({ avoid: e.target.value })} />
            </label>
            <label className="field span-2">
              <span>Anything else for the writer?</span>
              <input
                value={options.notes}
                placeholder="e.g. Grandma loves old movies"
                onChange={(e) => set({ notes: e.target.value })}
              />
            </label>
          </div>
        </details>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-gold" disabled={!ready || step === 'planning'} onClick={makePlan}>
          {step === 'planning' ? 'Making a list…' : 'Make a list of categories'}
        </button>
        {!ready && <span className="hint">Connect your OpenAI key first.</span>}
        {step === 'planning' && <span className="hint">About ten seconds…</span>}
      </div>
    );
  }

  if (step === 'plan' && plan) {
    const slotRow = (slot: PlanSlot, key: string, title: string) => (
      <div className="plan-row" key={key}>
        <input value={title} onChange={(e) => editTitle(slot, e.target.value)} aria-label="Category title" />
        <button
          className={`icon-btn ${rolling === key ? 'spinning' : ''}`}
          title="Roll a different category"
          aria-label="Roll a different category"
          disabled={!!rolling}
          onClick={() => reroll(slot, key)}
        >
          <IconDice />
        </button>
      </div>
    );
    return (
      <div className="board-maker">
        <p className="hint">You only ever see the category names. Rename any, or roll the dice for a different one.</p>
        <div className="plan-grid">
          {plan.rounds.map((cats, r) => (
            <div key={r} className="plan-col">
              <h4>Round {r + 1}</h4>
              {cats.map((c, i) => slotRow({ round: r, index: i }, `r${r}c${i}`, c.title))}
            </div>
          ))}
          <div className="plan-col">
            <h4>Final</h4>
            {slotRow('final', 'final', plan.final.title)}
            <h4>Tiebreaker</h4>
            {slotRow('tiebreaker', 'tiebreaker', plan.tiebreaker.title)}
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button className="btn btn-gold" onClick={write} disabled={!!rolling}>
            Looks good. Write the clues
          </button>
          <button className="btn btn-quiet" onClick={() => setStep('options')}>
            Back
          </button>
        </div>
      </div>
    );
  }

  // Writing / failed
  const done = tasks.filter((t) => t.status === 'done').length;
  const groups = [...new Set(tasks.map((t) => t.group))];
  return (
    <div className="board-maker">
      <p className="workshop-status">
        {step === 'failed'
          ? "A few categories didn't come out right. Try them again; everything that worked is kept."
          : polishing
            ? 'One last look to make sure no answer turns up twice…'
            : `The elves are writing every clue and checking it twice: ${done} of ${tasks.length} wrapped. Keep this page open for a few minutes.`}
      </p>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} />
      </div>
      <div className="task-groups">
        {groups.map((g) => (
          <div key={g} className="task-group">
            <h4>{g}</h4>
            {tasks
              .filter((t) => t.group === g)
              .map((t) => (
                <div key={t.key} className={`task task-${t.status}`}>
                  <span className="task-icon">{TASK_ICONS[t.status]}</span>
                  <span className="task-label">{t.label}</span>
                  <span className="task-status">{t.status === 'error' ? t.error : t.status === 'done' ? t.note : STATUS_TEXT[t.status]}</span>
                </div>
              ))}
          </div>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        {step === 'failed' && (
          <button className="btn btn-gold" onClick={write}>
            Try those again
          </button>
        )}
        <button className="btn btn-quiet" onClick={cancel}>
          {step === 'failed' ? 'Back to categories' : 'Cancel'}
        </button>
      </div>
    </div>
  );
}
