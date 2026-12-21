import type * as Phaser from 'phaser';

/** Player-facing help, independent of the private developer tools. */
const HELP_ID = 'arkanis-player-help';
const CONTROL_ROWS = [
  ['Moverse', 'Flechas o WASD', 'Cruceta o stick'],
  ['Acción', 'Espacio', 'A'],
  ['Saltar', 'Mayús', 'B'],
  ['Vela / remo', 'V', 'X'],
  ['Mapa', 'M', 'Y'],
  ['Menú de pausa', 'P', 'START'],
  ['Portajoyas', 'J', 'Toca el título en pantalla']
] as const;
const bound = new WeakSet<Phaser.Game>();

export function helpButton(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Text {
  const button = scene.add.text(x, y, '❔ Cómo jugar', {
    fontFamily: 'IM Fell English, Georgia, serif', fontSize: '19px', color: '#f5e1af',
    backgroundColor: '#21372c', padding: {x: 13, y: 7},
    stroke: '#16231e', strokeThickness: 2
  }).setOrigin(.5).setDepth(10).setInteractive({useHandCursor: true});
  button.on('pointerover', () => button.setColor('#fff2ce'));
  button.on('pointerout', () => button.setColor('#f5e1af'));
  button.on('pointerdown', () => openPlayerHelp(scene.game));
  return button;
}

function el<T extends keyof HTMLElementTagNameMap>(tag: T, text?: string): HTMLElementTagNameMap[T] {
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  return node;
}

export function openPlayerHelp(game: Phaser.Game, options:{closeLabel?:string}={}): void {
  if(document.getElementById(HELP_ID))return;
  const before = document.activeElement;
  const dialog=el('dialog');
  dialog.id=HELP_ID;
  dialog.setAttribute('aria-labelledby','arkanis-player-help-title');
  dialog.append(el('div','LAS TIERRAS DE ARKANIS'));
  const title = el('h1','Cómo jugar');
  title.id='arkanis-player-help-title';
  dialog.append(title,el('p','Pulsa Acción para hablar, recoger objetos o usar la herramienta que toque en cada lugar.'));
  const table=el('table');
  const head=el('thead'), headings=el('tr');
  for(const name of ['Acción en el juego','Teclado','Mando USB'])headings.append(el('th',name));
  head.append(headings);table.append(head);
  const rows=el('tbody');
  for(const [move,key,pad] of CONTROL_ROWS){
    const row=el('tr'), label=el('th',move);
    label.scope='row';
    row.append(label,el('td',key),el('td',pad));rows.append(row);
  }
  table.append(rows);dialog.append(table);
  const shortcuts=el('p');
  shortcuts.append(el('kbd','Ctrl + Alt + T'),document.createTextNode(' Oculta o muestra los mandos táctiles.'));
  dialog.append(shortcuts);
  const more=el('p');
  more.append(el('kbd','?'),document.createTextNode(' Abre esta guía. '),el('kbd','Esc'),document.createTextNode(' La cierra.'));
  dialog.append(more);
  const close=el('button',options.closeLabel??'Volver al juego');
  close.type='button';
  close.onclick=()=>dialog.close();
  dialog.append(close);
  const wasPaused=game.isPaused;
  let closed=false;
  const onClose=()=>{
    if(closed)return;
    closed=true;dialog.remove();
    for(const scene of game.scene.getScenes(true)) scene.input.keyboard?.resetKeys();
    if(!wasPaused)game.resume();
    if(before instanceof HTMLElement && before!==document.body)before.focus();
  };
  dialog.addEventListener('close',onClose,{once:true});
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  document.body.append(dialog);
  if(!wasPaused)game.pause();
  dialog.showModal();
  close.focus();
}

export function installPlayerHelp(game: Phaser.Game): void {
  if(bound.has(game))return;
  bound.add(game);
  const key=(e: KeyboardEvent)=>{
    if(!e.isTrusted || e.ctrlKey || e.altKey || e.metaKey)return;
    const dialog=document.getElementById(HELP_ID) as HTMLDialogElement|null;
    if(e.key==='Escape'&&dialog){
      e.preventDefault();e.stopImmediatePropagation();dialog.close();return;
    }
    if(e.key!=='?')return;
    if(e.target instanceof HTMLElement&&(e.target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat&&!dialog)openPlayerHelp(game);
  };
  window.addEventListener('keydown',key,true);
  game.events.once('destroy',()=>{
    window.removeEventListener('keydown',key,true);
    document.getElementById(HELP_ID)?.remove();
  });
}
