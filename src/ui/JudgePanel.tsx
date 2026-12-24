import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { judgeResponse, type JudgeResult } from '../ai/judge';
import type { AiSettings } from '../ai/openai';
import { IconCheck, IconX } from './decor';

/**
 * The host types what the team said (or a phone sends it) and we check it
 * without showing the answer: against the answer card, then with the AI judge
 * when the card isn't an exact match. The host always makes the final call.
 */
const VERDICT_TEXT: Record<JudgeResult['source'], Record<JudgeResult['verdict'], string>> = {
  match: { correct: "✓ That's it!", incorrect: '✗ Not quite.' },
  typo: { correct: '✓ Close enough: just a spelling slip.', incorrect: '✗ Not quite.' },
  card: { correct: "✓ That's it!", incorrect: "✗ That's not on the answer card." },
  ai: { correct: '✓ The judge accepts that.', incorrect: '✗ The judge says not quite.' },
};

export function JudgePanel({
  teamName,
  teamColor,
  category,
  clue,
  response,
  alternates,
  ai,
  onRule,
  onReveal,
  revealed,
  prompt = 'Type their answer…',
  hint,
  title,
  initialGiven,
  autoCheck = false,
  remoteGiven,
  badge,
}: {
  teamName: string;
  teamColor?: string;
  category: string;
  clue: string;
  response: string;
  alternates: string[];
  ai: AiSettings | null;
  onRule: (correct: boolean) => void;
  onReveal?: () => void;
  revealed: boolean;
  prompt?: string;
  /** Shown before anything is checked (nothing by default, to keep the screen calm). */
  hint?: string;
  /** Overrides "<team>, go ahead". */
  title?: ReactNode;
  /** Starts filled in (an answer sent from a phone). */
  initialGiven?: string;
  /** Check the starting answer straight away. */
  autoCheck?: boolean;
  /** An answer the team typed on a phone just now: it goes in the box and gets checked. */
  remoteGiven?: { id: string; text: string };
  /** A little extra by the title (how quickly they buzzed). */
  badge?: ReactNode;
}) {
  const [given, setGiven] = useState(initialGiven ?? '');
  const [checkedText, setCheckedText] = useState('');
  const [result, setResult] = useState<JudgeResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [fromPhone, setFromPhone] = useState(!!initialGiven);
  const requestId = useRef(0);

  const suggestion = result && checkedText === given ? result.verdict : null;

  /** Enter checks the answer, and a second Enter confirms the verdict. A phone's answer is only ever checked. */
  async function check(text = given, fresh = false) {
    const clean = text.trim();
    if (!clean) return;
    if (!fresh && suggestion) {
      onRule(suggestion === 'correct');
      return;
    }
    if (!fresh && checking) return;
    const id = ++requestId.current;
    setChecking(true);
    setResult(null);
    const r = await judgeResponse(ai, { category, clue, response, alternates, given: clean });
    if (id !== requestId.current) return;
    setChecking(false);
    setCheckedText(text);
    setResult(r);
  }
  const checkRef = useRef(check);
  checkRef.current = check;

  // An answer from a phone checks itself, so the host only has to confirm.
  useEffect(() => {
    if (autoCheck && initialGiven) void checkRef.current(initialGiven, true);
  }, [autoCheck, initialGiven]);
  const remoteId = remoteGiven?.id;
  const remoteText = remoteGiven?.text;
  useEffect(() => {
    if (!remoteId || !remoteText) return;
    setGiven(remoteText);
    setFromPhone(true);
    void checkRef.current(remoteText, true);
  }, [remoteId, remoteText]);

  return (
    <div className="judge" style={{ '--team': teamColor } as CSSProperties}>
      <div className="judge-title">
        {title ??
          (fromPhone ? (
            <>
              <b>{teamName}</b> answered
            </>
          ) : (
            <>
              <b>{teamName}</b>, go ahead
            </>
          ))}
        {badge}
      </div>
      <form
        className="judge-form"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <input
          autoFocus
          className={fromPhone && given ? 'from-phone' : undefined}
          value={given}
          onChange={(e) => setGiven(e.target.value)}
          placeholder={prompt}
          aria-label={prompt}
          autoComplete="off"
          spellCheck={false}
        />
        <button className="btn" type="submit" disabled={!given.trim() || checking}>
          {checking ? 'Checking…' : suggestion ? 'Confirm' : 'Check'}
        </button>
      </form>
      <div className="judge-result" aria-live="polite">
        {checking && <span className="thinking">Checking it twice…</span>}
        {!checking && result && checkedText === given && (
          // One short line on the TV; any details are there on hover for the host.
          <span className={result.verdict === 'correct' ? 'ok' : 'bad'} title={result.aiError}>
            {VERDICT_TEXT[result.source][result.verdict]}{' '}
            {result.verdict === 'correct' ? 'Press Enter to award it.' : 'Press Enter to confirm.'}
            {result.aiError && <span className="judge-offline"> (The AI judge didn't answer.)</span>}
          </span>
        )}
        {!checking && !result && !revealed && hint && <span className="hint">{hint}</span>}
      </div>
      <div className="judge-buttons">
        <button className={`btn btn-correct ${suggestion === 'correct' ? 'suggested' : ''}`} onClick={() => onRule(true)}>
          <IconCheck /> Correct
        </button>
        <button className={`btn btn-wrong ${suggestion === 'incorrect' ? 'suggested' : ''}`} onClick={() => onRule(false)}>
          <IconX /> Wrong
        </button>
        {onReveal && !revealed && (
          <button className="btn btn-quiet" onClick={onReveal} title="Shows everyone the answer. No more buzzing after this.">
            Show the answer
          </button>
        )}
      </div>
    </div>
  );
}
