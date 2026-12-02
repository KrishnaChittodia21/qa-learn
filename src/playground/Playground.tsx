// The topic page's "Playground" tab: an animated 3D model of the topic, told in chapters.
// Lazy-loaded with its engine and GSAP; the topic's script loads on top (src/playground/topics/<topic-id>.ts).
// Ported from system-design-learn's playground (class prefix renamed pg- → tpg-, since qa-learn already uses .pg).
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { mountPlayground } from './engine/stage';
import { loadPlayground } from './registry';
import './playground.css';
import { ViewControls } from './ViewControls';

const HAS_KEYBOARD = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export default function Playground({ topicId, topicTitle }: { topicId: string; topicTitle: string }) {
  const root = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    let dispose: (() => void) | undefined;
    loadPlayground(topicId)
      ?.then((script) => {
        if (live && root.current) dispose = mountPlayground(root.current, script);
      })
      .catch(() => live && setFailed(true)); // a chunk that failed to load (offline)
    return () => {
      live = false;
      dispose?.();
    };
  }, [topicId]);

  if (failed) return <div className="tpg-failed">The playground could not load. Check your connection and reload the page.</div>;

  return (
    <section className="tpg" ref={root} aria-label={`${topicTitle}: playground`}>
      {/* on phones the drawing's readout shows here, above the panning sheet (engine: kit.readout) */}
      <div className="tpg-readout" aria-live="polite" hidden />
      {/* on phones the sheet keeps a readable width and pans sideways inside this frame */}
      <div className="tpg-pan">
        <div className="tpg-sheet">
          {/* the effects canvas sits with the drawing so a zoom keeps bursts on their parts */}
          <ViewControls>
            <svg className="tpg-dwg" viewBox="0 0 1200 680" role="img" />
            <canvas className="tpg-fx" aria-hidden="true" />
          </ViewControls>
        </div>
      </div>
      <p className="tpg-pan-hint">Drag the drawing sideways to see all of it.</p>

      <div className="tpg-cap">
        <div className="tpg-num" aria-hidden="true">
          01
        </div>
        <div aria-live="polite">
          <div className="tpg-kind" />
          <h2 className="tpg-title" />
          <div className="tpg-body" />
        </div>
        <div className="tpg-try" role="group" aria-label="Try it" />
      </div>

      <div className="tpg-scrub">
        <button type="button" className="tpg-iconbtn tpg-play" aria-label="Pause">
          <Pause size={16} aria-hidden className="tpg-ico-pause" />
          <Play size={16} aria-hidden className="tpg-ico-play" />
        </button>
        <button type="button" className="tpg-iconbtn tpg-replay" aria-label="Replay this chapter">
          <RotateCcw size={16} aria-hidden />
        </button>
        <div className="tpg-track">
          <div className="tpg-bar">
            <i className="tpg-fill" />
          </div>
          <div className="tpg-marks" role="group" aria-label="Chapters" />
        </div>
        <button type="button" className="tpg-btn tpg-btn--primary tpg-next">
          <span className="tpg-next-lbl">Next</span>
          <ArrowRight size={16} aria-hidden className="tpg-ico-next" />
          <RotateCcw size={16} aria-hidden className="tpg-ico-top" />
        </button>
      </div>
      {HAS_KEYBOARD ? (
        <p className="tpg-keys">
          <kbd>←</kbd> <kbd>→</kbd> chapter · <kbd>Space</kbd> pause · <kbd>R</kbd> replay · hover or focus a part of the drawing to read its spec
        </p>
      ) : (
        <p className="tpg-keys">Tap a part of the drawing to read its spec</p>
      )}
    </section>
  );
}
