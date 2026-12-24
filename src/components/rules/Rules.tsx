'use client';

import { useState, useTransition } from 'react';
import { publishPolicy } from '@/app/actions';
import { ErrorText } from '@/components/ui/ErrorText';
import { requiredSignoffs } from '@/domain/approval';
import { toCents, toText } from '@/domain/money';
import type { Policy } from '@/services/policy';
import { diagramNodes, type NodeId } from './diagram';
import { StepPanel, TestPanel, type AiStatus, type Draft } from './panels';
import { RulesDiagram } from './RulesDiagram';

const ZOOM = { min: 0.6, max: 1.4, step: 0.1 };

const toDraft = ({ autoLimit, singleLimit, checks }: Policy): Draft => ({
  autoLimit: toText(autoLimit),
  singleLimit: toText(singleLimit),
  checks,
});

type Props = { published: Policy; editable: boolean; ai: AiStatus };

/** The approval rules as a diagram. Changes apply only once they are published. */
export function Rules({ published, editable, ai }: Props) {
  const [saved, setSaved] = useState(published);
  const [draft, setDraft] = useState(() => toDraft(published));
  const [selected, setSelected] = useState<NodeId>('review');
  const [testing, setTesting] = useState(false);
  const [testAmount, setTestAmount] = useState('3406.15');
  const [newSupplier, setNewSupplier] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState<string>();
  const [waiting, startTransition] = useTransition();

  const autoLimit = toCents(draft.autoLimit);
  const singleLimit = toCents(draft.singleLimit);
  // While a limit is being typed it may not be valid, so the diagram keeps the published one.
  const limits = {
    autoLimit: autoLimit ?? saved.autoLimit,
    singleLimit: singleLimit ?? saved.singleLimit,
  };
  const hasChanges =
    autoLimit !== saved.autoLimit ||
    singleLimit !== saved.singleLimit ||
    JSON.stringify(draft.checks) !== JSON.stringify(saved.checks);

  const cents = toCents(testAmount);
  const testRoute =
    testing && cents ? requiredSignoffs(cents, limits, !newSupplier).length : undefined;
  const nodes = diagramNodes(limits);

  const publish = () =>
    startTransition(async () => {
      if (autoLimit === null || singleLimit === null) {
        setError('Check the limits.');
        return;
      }
      const policy = { autoLimit, singleLimit, checks: draft.checks };
      const result = await publishPolicy(policy);
      setError(result.error);
      if (!result.error) setSaved(policy);
    });

  const discard = () => {
    setDraft(toDraft(saved));
    setError(undefined);
  };

  const zoomBy = (change: number) =>
    setZoom((current) => {
      const next = Number((current + change).toFixed(1));
      return Math.min(ZOOM.max, Math.max(ZOOM.min, next));
    });

  return (
    <>
      <header className="bar">
        <h1>Who signs off each invoice</h1>
        <span className="tag">{hasChanges ? 'Unpublished changes' : 'Published'}</span>
        <span className="grow small muted">
          {!editable && 'Only the finance director can change this. Sign in as Alina to try it.'}
        </span>
        <ErrorText>{error}</ErrorText>
        {editable && (
          <>
            <button className="button" disabled={!hasChanges || waiting} onClick={discard}>
              Discard
            </button>
            <button className="button primary" disabled={!hasChanges || waiting} onClick={publish}>
              Publish
            </button>
          </>
        )}
      </header>

      <div className="columns">
        <div className="stagearea">
          <RulesDiagram
            nodes={nodes}
            zoom={zoom}
            checksOn={Object.values(draft.checks).filter(Boolean).length}
            selected={testing ? undefined : selected}
            activeRoute={testRoute}
            onSelect={(id) => {
              setSelected(id);
              setTesting(false);
            }}
          />
          <div className="floating">
            <button aria-pressed={!testing} onClick={() => setTesting(false)}>
              Editor
            </button>
            <button aria-pressed={testing} onClick={() => setTesting(true)}>
              Test
            </button>
            <i />
            <button className="neutral" aria-label="Zoom out" onClick={() => zoomBy(-ZOOM.step)}>
              -
            </button>
            <span className="num">{Math.round(zoom * 100)}%</span>
            <button className="neutral" aria-label="Zoom in" onClick={() => zoomBy(ZOOM.step)}>
              +
            </button>
          </div>
        </div>
        <aside className="panel" aria-label="Step details">
          {testing ? (
            <TestPanel
              amount={testAmount}
              newSupplier={newSupplier}
              route={testRoute}
              onAmount={setTestAmount}
              onNewSupplier={setNewSupplier}
            />
          ) : (
            <StepPanel
              node={nodes.find((node) => node.id === selected)!}
              draft={draft}
              valid={{ autoLimit: autoLimit !== null, singleLimit: singleLimit !== null }}
              editable={editable}
              ai={ai}
              onChange={setDraft}
            />
          )}
        </aside>
      </div>
    </>
  );
}
