// « Toutes les pièces du dossier » : les sources que Bricky croise forment un puzzle autour d'une
// case vide, puis la pièce Bricky vient s'y emboîter (portée par le curseur) et le verdict apparaît.
// Version claire, verre dépoli discret. Seule la pièce centrale bouge, en boucle lente ;
// avec le mouvement réduit, l'image reste figée sur l'état assemblé. CSS : app/finitions.css (.pz-*).

// Pièce de puzzle dans une boîte 0..100 : encoche en haut et à gauche, tenon à droite et en bas,
// pour que les pièces voisines s'emboîtent. Le viewBox laisse dépasser les tenons.
const PIECE = "M0,0 L38,0 A13,13 0 1 0 62,0 L100,0 L100,38 A13,13 0 1 1 100,62 L100,100 L62,100 A13,13 0 1 1 38,100 L0,100 L0,62 A13,13 0 1 0 0,38 Z";

function Shape({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="-15 -15 130 130" aria-hidden="true">
      <path d={PIECE} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export type PuzzleSource = { k: string; name: string };

export function PuzzleAssemble({ sources, verdict }: { sources: PuzzleSource[]; verdict: string }) {
  // 8 cases autour du centre, dans l'ordre de lecture.
  const cells: [number, number][] = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
  return (
    <div className="pz" aria-hidden="true">
      <div className="pz-board">
        {sources.slice(0, 8).map((s, i) => (
          <div key={s.name} className="pz-piece" style={{ ["--c" as string]: cells[i][0], ["--r" as string]: cells[i][1], animationDelay: `${i * 70}ms` }}>
            <Shape className="pz-shape" />
            <span className="pz-label"><small>{s.k}</small><b>{s.name}</b></span>
          </div>
        ))}
        <div className="pz-slot" style={{ ["--c" as string]: 1, ["--r" as string]: 1 }}>
          <Shape className="pz-shape pz-shape-slot" />
          <span className="pz-ripple" />
        </div>
        <div className="pz-piece pz-bricky" style={{ ["--c" as string]: 1, ["--r" as string]: 1 }}>
          <Shape className="pz-shape" />
          <span className="pz-mark">B</span>
          <svg className="pz-cursor" viewBox="0 0 24 24"><path d="M5 3l14 7.5-6.2 1.6L10 18.5z" /></svg>
        </div>
      </div>
      <div className="pz-verdict"><span className="pz-verdict-dot" />{verdict}</div>
    </div>
  );
}
