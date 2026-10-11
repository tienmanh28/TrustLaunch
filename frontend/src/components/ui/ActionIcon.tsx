import {Copy, RotateCw} from 'lucide-react';
/** Decorative action affordances; accessible labels remain on the control. */
export function ActionIcon({kind}: {kind: 'copy' | 'refresh'}) {
  const Icon = kind === 'copy' ? Copy : RotateCw;
  return <Icon className="tl-action-icon" size={15} aria-hidden="true"/>;
}
