"use client";

import { useMemo } from "react";
import { cn } from "cn";

import type { Desenho, Op } from "./desenho";
import { modulosQr } from "./fila";

const PT_MM = 0.3528;

function Qr({ op }: { op: Extract<Op, { t: "qr" }> }) {
  const caminho = useMemo(() => {
    const { lado, escuros } = modulosQr(op.conteudo);
    const m = op.lado / lado;
    return escuros.map(([l, c]) => `M${op.x + c * m} ${op.y + l * m}h${m}v${m}h${-m}z`).join("");
  }, [op]);
  return <path d={caminho} fill="currentColor" shapeRendering="crispEdges" />;
}

/** Uma etiqueta desenhada em SVG, na proporção do papel (mesmas operações do PDF). */
export function PreviaEtiqueta({
  desenho,
  largura,
  altura,
  className,
  rotulo,
}: {
  desenho: Desenho;
  largura: number;
  altura: number;
  className?: string;
  rotulo?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${largura} ${altura}`}
      role="img"
      aria-label={rotulo ?? "Prévia da etiqueta"}
      className={cn("block h-auto w-full rounded-md bg-white text-black shadow-sm ring-1 ring-border", className)}
      style={{ aspectRatio: `${largura} / ${altura}` }}
    >
      {desenho.ops.map((op, i) =>
        op.t === "texto" ? (
          <text
            key={i}
            x={op.x}
            y={op.y}
            fontSize={op.tam * PT_MM}
            fontWeight={op.negrito ? 700 : 400}
            fontFamily="Helvetica, Arial, sans-serif"
            textAnchor={op.alinhar === "center" ? "middle" : "start"}
            fill="currentColor"
          >
            {op.texto}
          </text>
        ) : op.t === "linha" ? (
          <line key={i} x1={op.x1} y1={op.y1} x2={op.x2} y2={op.y2} stroke="currentColor" strokeWidth={0.25} />
        ) : (
          <Qr key={i} op={op} />
        ),
      )}
    </svg>
  );
}
