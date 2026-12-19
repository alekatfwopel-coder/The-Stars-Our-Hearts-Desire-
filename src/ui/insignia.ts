 const svg=(inside: string)=>`<svg viewBox="0 0 100 100" width="100%" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${inside}</svg>`;
 const orbit='<circle cx="50" cy="50" r="41"/><circle cx="50" cy="50" r="46" stroke-dasharray="1 4"/>';
 export const seals=[svg(orbit+'<path d="M50 0 56 39 80 20 61 44 100 50 61 56 80 80 56 61 50 100 44 61 20 80 39 56 0 50 39 44 20 20 44 39Z" fill="currentColor" stroke="none"/><circle cx="50" cy="50" r="24"/>'),
 svg('<path d="M50 2 91 26V74L50 98 9 74V26Z M50 8 85 29V71L50 92 15 71V29Z"/><path d="M24 66V36L50 55 76 36V66H65V56L50 68 35 56V66Z M38 35 50 24 62 35 50 46Z" fill="currentColor"/>'),
 svg('<circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="25" stroke-width="5"/><ellipse cx="50" cy="50" rx="52" ry="13" transform="rotate(-33 50 50)"/><path d="M50 31 55 45 69 50 55 55 50 69 45 55 31 50 45 45Z" fill="currentColor"/>'),
 // The newcomers: a balance for the Sable Exchange, a gear for Corvane, a lantern for the Grey Lantern Company.
 svg(orbit+'<path d="M50 22V78 M28 34H72 M28 34 18 56H38Z M72 34 62 56H82Z M36 78H64"/><circle cx="50" cy="20" r="4" fill="currentColor"/>'),
 svg(orbit+'<circle cx="50" cy="50" r="14"/><path d="M50 22V30 M50 70V78 M22 50H30 M70 50H78 M30 30 36 36 M64 64 70 70 M30 70 36 64 M64 36 70 30" stroke-width="7"/>'),
 svg(orbit+'<path d="M40 30H60 M44 24H56 M38 30 34 68H66L62 30 M36 68H64V74H36Z"/><path d="M50 40C44 48 44 56 50 62 56 56 56 48 50 40Z" fill="currentColor"/>')];
 function woodcut(){
  let art='<circle cx="426" cy="55" r="47" fill="var(--trim)"/><ellipse cx="426" cy="55" rx="111" ry="10" transform="rotate(-19 426 55)" fill="none" stroke="var(--sheet)" stroke-width="3"/>';
  for(let i=0;i<35;i++)art+=`<path d="M0 ${i*3.5}h640" stroke="currentColor" opacity=".24" stroke-width=".65"/>`;
  for(let j=0;j<3;j++){
   let d='M0 135';
   for(let x=0;x<=640;x+=4)d+=' L'+x+' '+(74+j*18+Math.sin(x*.036+j)*13+Math.cos(x*.076)*5+Math.sin(x*1.73)*3);
   art+=`<path d="${d} V150H0Z" fill="currentColor" opacity="${.22+.28*j}"/>`;
  }
  for(let i=0;i<30;i++){
   const x=40+i*7,y=90-55*Math.exp(-((i-14)**2)/20)-11*Math.sin(i*7);
   art+=`<path d="M${x} 128V${y}l3 -9 4 9V128Z" fill="currentColor"/><path d="M${x+3} ${y+3}v${100-y}" stroke="var(--sheet)" stroke-width=".8" opacity=".8"/>`
  }
  return `<svg viewBox="0 0 640 126" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art}</svg>`;
 }
export const engraving = woodcut();
