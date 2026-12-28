import type { BuildingType, Terrain } from '../game/data';

export type IconKey = BuildingType | Terrain;

const INK = '#3A2D28';

export function TileIcon({ id, size = 30, className }: { id: IconKey; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 36 36" width={size} height={size} className={className} aria-hidden="true" data-icon={id}
      fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {glyph(id)}
    </svg>
  );
}

function glyph(id: IconKey) {
  switch (id) {
    case 'sonnenfenster':
      return (<>
        <rect x="6" y="7" width="24" height="22" rx="4" fill="#F2CC8F" />
        <path d="M10 24a8 8 0 0 1 16 0" fill="#F4A261" />
        <line x1="18" y1="7" x2="18" y2="29" />
        <line x1="6" y1="18" x2="30" y2="18" />
      </>);
    case 'hofbaum':
      return (<>
        <rect x="15" y="21" width="6" height="10" rx="1.5" fill="#C9A382" />
        <circle cx="18" cy="14" r="9" fill="#B7D1A3" />
        <circle cx="12" cy="17" r="5" fill="#C8DEB6" />
        <circle cx="24" cy="17" r="5" fill="#C8DEB6" />
      </>);
    case 'sonnenplatz':
      return (<>
        <ellipse cx="18" cy="24" rx="12" ry="6" fill="#F2CC8F" />
        <circle cx="18" cy="13" r="4.5" fill="#F4A261" />
        <path d="M18 5v2M11 8l1.5 1.5M25 8l-1.5 1.5M9 14h2M25 14h2" />
      </>);
    case 'fensterbank':
      return (<>
        <rect x="8" y="6" width="20" height="18" rx="2" fill="#DCEAF0" />
        <line x1="18" y1="6" x2="18" y2="24" />
        <line x1="8" y1="15" x2="28" y2="15" />
        <rect x="5" y="24" width="26" height="5" rx="2" fill="#E6C59C" />
      </>);
    case 'kratzbaum':
      return (<>
        <rect x="7" y="27" width="22" height="4" rx="2" fill="#D9B791" />
        <rect x="15" y="13" width="6" height="14" fill="#E8CFAF" />
        <line x1="15" y1="17" x2="21" y2="17" />
        <line x1="15" y1="22" x2="21" y2="22" />
        <rect x="9" y="8" width="18" height="5" rx="2.5" fill="#F2CC8F" />
        <circle cx="26" cy="19" r="2.2" fill="#F4A261" />
        <path d="M26 13v4" />
      </>);
    case 'fischbude':
      return (<>
        <path d="M6 15h24l-2-8H8z" fill="#F4A261" />
        <rect x="8" y="15" width="20" height="14" rx="2" fill="#FFF2DC" />
        <path d="M13 22c3-3 7-3 10 0-3 3-7 3-10 0zm10 0 3-2.5v5z" fill="#9BD1CA" />
      </>);
    case 'kuschelhoehle':
      return (<>
        <path d="M6 27c0-10 5-17 12-17s12 7 12 17z" fill="#EBC6A4" />
        <path d="M12 27c0-5 2.5-9 6-9s6 4 6 9z" fill="#7E6F64" />
        <path d="M13 9l-2-3M23 9l2-3" />
      </>);
    case 'kartonburg':
      return (<>
        <rect x="7" y="15" width="22" height="14" rx="1.5" fill="#E4BE92" />
        <path d="M7 15l4-6h14l4 6" fill="#F2D7B4" />
        <path d="M14 29v-7a4 4 0 0 1 8 0v7" fill="#9C7B5C" />
        <path d="M18 9v6" />
      </>);
    case 'milchbar':
      return (<>
        <path d="M13 8h10l1 5v15a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V13z" fill="#FFFDF9" />
        <rect x="12" y="18" width="12" height="7" fill="#DCEAF0" />
        <path d="M13 8h10" />
        <circle cx="18" cy="21.5" r="1.5" fill={INK} stroke="none" />
      </>);
    case 'katzenminze':
      return (<>
        <path d="M10 23h16l-2 7H12z" fill="#DF9B76" />
        <path d="M18 23V10" />
        <path d="M18 19c-6 0-8-4-7-8 4 0 7 3 7 8z" fill="#A9CFA0" />
        <path d="M18 17c6 0 8-4 7-8-4 0-7 3-7 8z" fill="#8DBE8C" />
      </>);
    case 'dachgarten':
      return (<>
        <rect x="12" y="14" width="12" height="16" rx="1.5" fill="#EDE2D2" />
        <path d="M9 14l9-7 9 7z" fill="#E89B74" />
        <circle cx="18" cy="21" r="2.8" fill="#F2CC8F" />
        <path d="M14 10c1-3 3-4 4-4s3 1 4 4" fill="#A9CFA0" />
      </>);
  }
}

export function MoonIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"
      fill="#3A2D28" stroke="#3A2D28" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
    </svg>
  );
}
