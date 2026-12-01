<<<<<<< Updated upstream
import { motion } from 'motion/react';
import { Check, ChevronRight, Lock } from 'lucide-react';
import type { Topic } from '../types';
import { useProgress } from '../lib/progress';
import { TAB_META, loopTabs, stepProgress, tabLabel, type TabId } from '../lib/studyLoop';
=======
import { Fragment } from 'react';
import { Lock } from 'lucide-react';
import type { Topic } from '../types';
import { useProgress } from '../lib/progress';
import { TAB_META, loopTabs, stepProgress, tabLabel, type TabId } from '../lib/studyLoop';
import { COMPANY_BY_TOPIC } from '../content';
import { hasPlayground } from '../playground/registry';

/** How many items a tab holds (shown as the mono count beside its label). */
function tabCount(topic: Topic, id: TabId): number {
  switch (id) {
    case 'playground':
      return 0; // not shown: its index already reads 3D
    case 'learn':
      return topic.sections.length;
    case 'code':
      return topic.codeChallenges.length;
    case 'interview':
      return topic.interviewQuestions.length;
    case 'envelope':
      return topic.envelopeQuestions.length;
    case 'cheat':
      return topic.cheatSheet.length;
    case 'exam':
      return topic.test.length;
    case 'company':
      return COMPANY_BY_TOPIC.get(topic.id)?.length ?? 0;
  }
}
>>>>>>> Stashed changes

/**
 * Sticky "Study path" stepper: the topic's tabs shown as the study loop, each with its
 * own mini progress. It is the tab bar (same `?tab=` ids), so it keeps tablist semantics.
 */
export function StudyPath({
  topic,
  tab,
  locks,
  onSelect,
}: {
  topic: Topic;
  tab: TabId;
  locks: Partial<Record<TabId, boolean>>;
  onSelect: (id: TabId) => void;
}) {
  const p = useProgress();
  const steps = loopTabs(topic);
  // "current" = the first step not yet complete; earlier ones are done, later ones todo
  const currentIdx = steps.findIndex((id) => !stepProgress(p, topic, id).complete);
<<<<<<< Updated upstream
  const extras: TabId[] = ['cheat'];
=======
  // beside the loop, not in it: the 3D Playground (right after Learn, only on topics with a model) and the Cheat Sheet
  const withModel = hasPlayground(topic.id);
  const extras: TabId[] = withModel ? ['playground', 'cheat'] : ['cheat'];
  const all: TabId[] = withModel ? [steps[0], 'playground', ...steps.slice(1), 'cheat'] : [...steps, 'cheat'];
>>>>>>> Stashed changes

  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = all.indexOf(tab);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
      onSelect(next);
      requestAnimationFrame(() => {
        const el = document.getElementById(`tab-${next}`);
        el?.focus();
        el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    }
  };

  const renderStep = (id: TabId, n: number) => {
    const meta = TAB_META[id];
    const prog = stepProgress(p, topic, id);
    const locked = !!locks[id];
    const idx = steps.indexOf(id);
<<<<<<< Updated upstream
    const state = locked ? 'locked' : prog.complete ? 'done' : idx === currentIdx ? 'current' : 'todo';
    const active = tab === id;
    const pct = prog.total ? Math.min(100, (prog.done / prog.total) * 100) : 0;
=======
    const state = extras.includes(id) ? 'extra' : locked ? 'locked' : prog.complete ? 'done' : idx === currentIdx ? 'current' : 'todo';
    const active = tab === id;
    const pct = id === 'exam' && prog.complete ? 100 : prog.total ? Math.min(100, (prog.done / prog.total) * 100) : 0;
    const count = tabCount(topic, id);
    const status = locked ? 'locked' : id === 'cheat' ? `${count} lines` : id === 'playground' ? '3D model' : prog.text;
>>>>>>> Stashed changes
    return (
      <button
        key={id}
        id={`tab-${id}`}
        role="tab"
        type="button"
        aria-selected={active}
        tabIndex={active ? 0 : -1}
        className={`path-step tab st-${state} ${active ? 'active' : ''}`}
        onClick={() => onSelect(id)}
        title={`${meta.why}${locked ? ' (Read every Learn section first)' : ''}`}
      >
<<<<<<< Updated upstream
        {active && <motion.span layoutId={`path-indicator-${topic.id}`} className="path-indicator" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
        <span className="path-icon" aria-hidden="true">
          {locked ? <Lock size={15} /> : state === 'done' ? <Check size={15} strokeWidth={3} /> : <Icon size={15} />}
=======
        <span className="ix" aria-hidden="true">
          {id === 'playground' ? '3D' : state === 'done' ? '✓' : String(n).padStart(2, '0')}
>>>>>>> Stashed changes
        </span>
        <span className="path-label">{tabLabel(topic, id)}</span>
        {locked ? (
          <span className="ct lk" aria-hidden="true">
            <Lock size={11} />
          </span>
        ) : (
          <span className="ct" aria-hidden="true">
            {count}
          </span>
<<<<<<< Updated upstream
          {id !== 'cheat' && (
            <span className="path-meta">
              {locked ? 'locked' : prog.text}
              <span className="path-bar" aria-hidden="true">
                <motion.span className="path-bar-fill" initial={false} animate={{ width: `${id === 'exam' && prog.complete ? 100 : pct}%` }} transition={{ duration: 0.4 }} />
              </span>
            </span>
          )}
        </span>
=======
        ) : id === 'playground' ? null : (
          <span className="ct" aria-hidden="true">
            {count}
          </span>
        )}
        <span className="sr-only">, {status}</span>
        {!extras.includes(id) && (
          <span className="path-bar" aria-hidden="true">
            <span className="path-bar-fill" style={{ width: `${pct}%` }} />
          </span>
        )}
>>>>>>> Stashed changes
      </button>
    );
  };

  return (
<<<<<<< Updated upstream
    <div className="study-path" role="tablist" aria-label="Study path" onKeyDown={onKeyDown}>
      {steps.map((id, i) => (
        <span key={id} className="path-item">
          {i > 0 && <ChevronRight size={14} className="path-sep" aria-hidden="true" />}
          {renderStep(id, i + 1)}
        </span>
      ))}
      <span className="path-spacer" />
      {extras.map((id) => renderStep(id))}
    </div>
=======
    <nav className="panel flat study-path tp-tabs" aria-label="Topic views">
      <div className="tabs" role="tablist" aria-label="Study path" onKeyDown={onKeyDown}>
        {steps.map((id, i) => (
          <Fragment key={id}>
            {renderStep(id, i + 1)}
            {i === 0 && withModel && renderStep('playground', 0)}
          </Fragment>
        ))}
        <span className="path-spacer" aria-hidden="true" />
        {renderStep('cheat', steps.length + 1)}
      </div>
    </nav>
>>>>>>> Stashed changes
  );
}
