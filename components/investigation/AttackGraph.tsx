"use client";

import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo, useState } from "react";
import { SOURCE_META } from "@/lib/assets";
import { entityKeys } from "@/lib/detectionEngine";
import { fmtClock, fmtDelta } from "@/lib/format";
import { groupStages, type AttackStage } from "@/lib/stages";
import type { Incident, LogSource, OCSFEvent } from "@/lib/types";
import { JsonDrawer } from "../JsonDrawer";
import { cn, scoreColor, SOURCE_ICON, TACTIC_HEX, TacticBadge } from "../ui";

type StageData = { stage: AttackStage; index: number; t0: number };
type LaneData = { source: LogSource };
type StageNode = Node<StageData, "stage">;
type LaneNode = Node<LaneData, "lane">;
type GraphNode = StageNode | LaneNode;

const COL_W = 280;
const ROW_H = 150;

function StageNodeView({ data, selected }: NodeProps<StageNode>) {
  const { stage, index, t0 } = data;
  const e = stage.last;
  const Icon = SOURCE_ICON[e.source];
  const meta = SOURCE_META[e.source];
  const color = e.mitre_tactic ? TACTIC_HEX[e.mitre_tactic] : "#8f8578";
  return (
    <div
      className={cn(
        "w-[236px] cursor-pointer rounded-2xl border-2 bg-ink-900 p-3 shadow-[0_16px_30px_-18px_rgba(120,70,30,0.5)] transition",
        selected ? "ring-2 ring-blush-400" : "hover:ring-1 hover:ring-ink-500",
      )}
      style={{ borderColor: `${color}88`, boxShadow: `0 0 22px -6px ${color}66` }}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0" style={{ background: color }} />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={cn("grid h-7 w-7 place-items-center rounded-lg ring-1 ring-inset", meta.color, meta.text, meta.ring)}>
            <Icon className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-ink-100">{meta.label}</p>
            <p className="text-[9px] text-ink-500">{meta.product}</p>
          </div>
        </div>
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink-800 px-1 font-mono text-[10px] text-ink-300">{index + 1}</span>
      </div>
      {e.mitre_tactic && <TacticBadge tactic={e.mitre_tactic} className="mt-2" />}
      <p className="mt-1.5 line-clamp-2 font-mono text-[11px] leading-snug text-ink-200" title={e.action}>
        {e.action}
        {stage.count > 1 && <span className="ml-1 rounded bg-ink-800 px-1 text-[10px] text-butter-300">×{stage.count}</span>}
      </p>
      <p className="mt-0.5 truncate font-mono text-[10px] text-ink-500">
        {e.actor} @ {e.src_ip} → {e.target}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-ink-400">
          {fmtClock(stage.first.timestamp)} <span className="text-ink-600">{index > 0 ? fmtDelta(Date.parse(stage.first.timestamp) - t0) : "T0"}</span>
        </span>
        <div className="flex items-center gap-1">
          <div className="h-1.5 w-10 overflow-hidden rounded-full bg-ink-800">
            <div className={cn("h-full", scoreColor(stage.maxScore))} style={{ width: `${stage.maxScore * 100}%` }} />
          </div>
          <span className="font-mono text-[10px] font-semibold text-ink-100">{stage.maxScore.toFixed(2)}</span>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0" style={{ background: color }} />
    </div>
  );
}

function LaneNodeView({ data }: NodeProps<LaneNode>) {
  const Icon = SOURCE_ICON[data.source];
  const meta = SOURCE_META[data.source];
  return (
    <div className={cn("flex w-[150px] items-center gap-2 rounded-lg border border-dashed px-3 py-2", meta.text)} style={{ borderColor: "#b9a99888" }}>
      <Icon className="h-4 w-4" />
      <div className="leading-tight">
        <p className="text-[11px] font-semibold">{meta.label}</p>
        <p className="text-[9px] text-ink-500">{meta.product}</p>
      </div>
    </div>
  );
}

const nodeTypes = { stage: StageNodeView, lane: LaneNodeView };

function sharedPivot(a: OCSFEvent[], b: OCSFEvent[]): string | null {
  const ka = new Set(a.flatMap(entityKeys));
  const hit = b.flatMap(entityKeys).find((k) => ka.has(k));
  return hit ?? null;
}

function buildGraph(inc: Incident): { nodes: GraphNode[]; edges: Edge[] } {
  const stages = groupStages(inc.events);
  const lanes = [...new Set(stages.map((s) => s.first.source))];
  const t0 = Date.parse(stages[0]?.first.timestamp ?? inc.first_seen);

  const nodes: GraphNode[] = lanes.map((src, i) => ({
    id: `lane-${src}`,
    type: "lane",
    position: { x: -200, y: i * ROW_H + 38 },
    data: { source: src },
    draggable: false,
    selectable: false,
  }));

  stages.forEach((st, i) => {
    nodes.push({
      id: `s${i}`,
      type: "stage",
      position: { x: i * COL_W, y: lanes.indexOf(st.first.source) * ROW_H },
      data: { stage: st, index: i, t0 },
    });
  });

  const edges: Edge[] = [];
  for (let i = 1; i < stages.length; i++) {
    const prev = stages[i - 1];
    const cur = stages[i];
    let pivot = sharedPivot(prev.events, cur.events);
    if (!pivot) {
      for (let j = i - 2; j >= 0 && !pivot; j--) pivot = sharedPivot(stages[j].events, cur.events);
    }
    const color = cur.last.mitre_tactic ? TACTIC_HEX[cur.last.mitre_tactic] : "#8f8578";
    edges.push({
      id: `e${i}`,
      source: `s${i - 1}`,
      target: `s${i}`,
      type: "smoothstep",
      animated: true,
      markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
      style: { stroke: color, strokeWidth: 2 },
      label: pivot ? `${pivot.replace(":", ": ")} · ${fmtDelta(Date.parse(cur.first.timestamp) - Date.parse(prev.last.timestamp))}` : fmtDelta(Date.parse(cur.first.timestamp) - Date.parse(prev.last.timestamp)),
      labelStyle: { fill: "#1b1712", fontSize: 10, fontFamily: "var(--font-jetbrains)" },
      labelBgStyle: { fill: "#fffcf7", fillOpacity: 0.95 },
      labelBgPadding: [6, 3],
      labelBgBorderRadius: 4,
    });
  }
  return { nodes, edges };
}

function Flow({ inc, onOpen }: { inc: Incident; onOpen: (events: OCSFEvent[], title: string) => void }) {
  const graph = useMemo(() => buildGraph(inc), [inc]);
  const [nodes, , onNodesChange] = useNodesState<GraphNode>(graph.nodes);
  const [edges, , onEdgesChange] = useEdgesState<Edge>(graph.edges);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      forceColorMode="light"
      fitView
      fitViewOptions={{ padding: 0.15 }}
      minZoom={0.3}
      maxZoom={1.6}
      nodesConnectable={false}
      zoomOnScroll={false}
      preventScrolling={false}
      onNodeClick={(_, n) => {
        if (n.type === "stage") {
          const st = (n as StageNode).data.stage;
          onOpen(st.events, `Stage ${(n as StageNode).data.index + 1}: ${st.last.action}`);
        }
      }}
      proOptions={{ hideAttribution: true }}
      style={{ background: "transparent" }}
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#d8cbbb" />
      <Controls showInteractive={false} position="bottom-right" />
    </ReactFlow>
  );
}

export function AttackGraph({ inc }: { inc: Incident }) {
  const [open, setOpen] = useState<{ events: OCSFEvent[]; title: string } | null>(null);
  return (
    <div className="relative h-[440px] w-full">
      {/* Remount when the chain grows so the layout re-fits live. */}
      <Flow key={`${inc.id}-${inc.events.length}`} inc={inc} onOpen={(events, title) => setOpen({ events, title })} />
      <JsonDrawer events={open?.events ?? null} title={open?.title} onClose={() => setOpen(null)} />
    </div>
  );
}
