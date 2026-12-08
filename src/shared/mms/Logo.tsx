import React from 'react'
import { bahlLogo } from './bahlLogo'
export function Logo({ size = 'md', tone = 'color' }: { size?: 'sm' | 'md' | 'lg'; tone?: 'color' | 'white' }) {
  const h = size === 'sm' ? 34 : size === 'lg' ? 108 : 48
  return <span className="inline-flex items-center gap-2 select-none" style={{height:h}}>
    <img src={bahlLogo} alt="Bank AL Habib emblem" style={{height:h,width:h,objectFit:'contain'}} />
    <span className="font-bold whitespace-nowrap" style={{color:tone === 'white' ? '#fff' : '#006B3F', fontSize:size === 'lg' ? 26 : 17}}>Bank AL Habib</span>
  </span>
}
