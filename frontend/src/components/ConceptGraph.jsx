import ReactFlow, { Background, Controls, MarkerType } from 'reactflow';
import 'reactflow/dist/style.css';

export default function ConceptGraph({ concepts, selectedId, onSelect }) {
  const nodes = concepts.map((c, idx) => ({
    id: c.concept_id,
    position: { x: 80 + (idx % 2) * 320, y: 40 + Math.floor(idx / 2) * 150 },
    data: {
      label: (
        <div className="text-left">
          <div className="text-[10px] font-mono text-slate-500">{c.concept_id}</div>
          <div className="text-xs font-bold text-slate-900">{c.title}</div>
          <div className="text-[10px] text-indigo-600 mt-0.5">
            {c.co_tags?.join(', ')} · {c.po_tags?.join(', ')}
          </div>
        </div>
      ),
    },
    style: {
      width: 230,
      padding: 10,
      borderRadius: 10,
      border:
        c.concept_id === selectedId
          ? '2px solid #4f46e5'
          : c.status === 'gap_detected'
          ? '2px solid #e11d48'
          : '1px solid #cbd5e1',
      background: c.concept_id === selectedId ? '#eef2ff' : '#ffffff',
    },
  }));

  const edges = [];
  concepts.forEach((c) => {
    (c.prerequisite_ids || []).forEach((preId) => {
      edges.push({
        id: `${preId}->${c.concept_id}`,
        source: preId,
        target: c.concept_id,
        animated: c.concept_id === selectedId,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
        style: { stroke: '#6366f1' },
      });
    });
  });

  return (
    <div className="h-[420px] w-full rounded-xl border border-slate-200 bg-white overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        onNodeClick={(_, node) => onSelect(node.id)}
      >
        <Background gap={16} color="#e2e8f0" />
        <Controls />
      </ReactFlow>
    </div>
  );
}