import { Dot } from '@/components/ui/Icon';
import { FIXED_WIRES, ROUTES, type DiagramNode, type NodeId } from './diagram';

type Props = {
  nodes: DiagramNode[];
  zoom: number;
  checksOn: number;
  selected?: NodeId;
  /** The way to highlight, by number of sign-offs. */
  activeRoute?: number;
  onSelect: (id: NodeId) => void;
};

export function RulesDiagram({ nodes, zoom, checksOn, selected, activeRoute, onSelect }: Props) {
  // The highlighted wires go last, so they are drawn on top.
  const routes = ROUTES.map((route, index) => ({ ...route, active: index === activeRoute })).sort(
    (a, b) => Number(a.active) - Number(b.active),
  );
  return (
    <div className="scroller">
      <div className="diagram" style={{ zoom }}>
        <svg className="wires" width="860" height="600" aria-hidden="true">
          <path d={FIXED_WIRES} />
          {routes.map(({ node, from, to, active }) => (
            <path key={node} className={active ? 'active' : undefined} d={from + to} />
          ))}
        </svg>
        {nodes.map(({ id, x, y, tone, icon, name, text }) => (
          <button
            key={id}
            className={`card node${routes.some((route) => route.active && route.node === id) ? ' active' : ''}`}
            style={{ left: x, top: y, minHeight: id === 'review' ? 104 : undefined }}
            aria-pressed={selected === id}
            onClick={() => onSelect(id)}
          >
            <span className={`strip t-${tone}`}>
              <Dot name={icon} tone={tone} size={17} />
              {name}
            </span>
            <span className="body">
              <span>{text}</span>
              {id === 'review' && <span className="muted small">{checksOn} of 4 checks on</span>}
            </span>
          </button>
        ))}
        <span className="wirelabel" style={{ left: 130, top: 398 }}>
          if wrong
        </span>
        <span className="wirelabel" style={{ left: 272, top: 300 }}>
          correct
        </span>
      </div>
    </div>
  );
}
