import type { SVGProps } from 'react';

export function BrandMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg className={`brand-mark ${className || ''}`} viewBox="0 0 64 64" role="img" aria-label="BLACK" {...props}>
      <defs>
        <radialGradient id="black-core" cx="34%" cy="27%" r="72%">
          <stop offset="0" stopColor="#172d45"/>
          <stop offset=".58" stopColor="#050b13"/>
          <stop offset="1" stopColor="#000"/>
        </radialGradient>
        <radialGradient id="black-orbit" cx="32%" cy="24%" r="78%">
          <stop offset="0" stopColor="#d8f0ff"/>
          <stop offset=".28" stopColor="#6fc0ff"/>
          <stop offset=".68" stopColor="#167bd1"/>
          <stop offset="1" stopColor="#073b70"/>
        </radialGradient>
        <filter id="black-glow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="2.4" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#black-core)" stroke="#4778a5" strokeWidth="1.5"/>
      <circle cx="32" cy="32" r="24" fill="none" stroke="#8dcaff" strokeOpacity=".34" strokeWidth="1"/>
      <circle cx="32" cy="32" r="12.5" fill="url(#black-orbit)" filter="url(#black-glow)"/>
      <circle cx="27.5" cy="26.5" r="3.2" fill="#fff" opacity=".7"/>
    </svg>
  );
}
