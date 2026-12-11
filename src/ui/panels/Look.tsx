// Wygląd bohatera: peleryny, ramki awatara i style nicku. Wyłącznie ozdoby.
// Część peleryn, animowane ramki i style nicku są w sklepie (zakładka Wygląd); niekupione prowadzą do sklepu.
import { FRAMES, FRAME_IDS, NICKS, NICK_IDS, SKINS, SKIN_IDS } from '../../data';
import { resUrl } from '../../art/render';
import { HeroSprite } from '../Arena';
import type { Game } from '../../engine/game';
import { Avatar } from '../Avatar';
import { Nick } from '../Nick';
import { Px } from '../Px';
import { fmt } from '../format';

export function LookView({ game, close }: { game: Game; close: () => void }) {
  const l = game.s.look;
  const toShop = () => { close(); game.openModal({ kind: 'shop', tab: 'wyglad' }); };
  const price = (gems: number) => <><Px src={resUrl('klejnot')} size={12} /> {fmt(gems)} w sklepie</>;
  return (
    <>
      <div class="row">
        <div><div class="eyebrow">Wygląd</div><div class="h">Peleryny, ramki i nick</div></div>
        <Avatar skin={l.skin} frame={l.frame} size={48} />
      </div>
      <p class="sub">Tylko ozdoby, nie zmieniają statystyk. Pelerynę widać w walce, a pelerynę, ramkę i styl nicku widzą też inni gracze na arenie, w rankingach, w klanie i na czacie.</p>
      <div class="eyebrow" style={{ marginTop: '6px' }}>Peleryny ({l.skins.length}/{SKIN_IDS.length})</div>
      <ul class="lookgrid capes">
        {SKIN_IDS.map(id => {
          const have = l.skins.includes(id);
          const on = l.skin === id;
          const gems = SKINS[id].gems;
          return (
            <li key={id} class={`${have ? '' : gems ? 'shop' : 'lock'}${on ? ' on' : ''}`}>
              <button disabled={on || (!have && !gems)} onClick={() => (have ? game.setSkin(id) : toShop())} aria-pressed={on}>
                <span class="lk-hero"><HeroSprite eq={{}} skin={id} /></span>
                <b>{SKINS[id].n}</b>
                <small>{on ? 'założona' : have ? 'załóż' : gems ? price(gems) : SKINS[id].src}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <div class="eyebrow" style={{ marginTop: '6px' }}>Ramki ({l.frames.length}/{FRAME_IDS.length})</div>
      <ul class="lookgrid frames">
        {FRAME_IDS.map(id => {
          const have = l.frames.includes(id);
          const on = l.frame === id;
          const gems = FRAMES[id].gems;
          return (
            <li key={id} class={`${have ? '' : gems ? 'shop' : 'lock'}${on ? ' on' : ''}`}>
              <button disabled={on || (!have && !gems)} onClick={() => (have ? game.setFrame(id) : toShop())} aria-pressed={on}>
                <Avatar skin={l.skin} frame={id} size={44} />
                <b>{FRAMES[id].n}</b>
                <small>{on ? 'wybrana' : have ? 'wybierz' : gems ? price(gems) : FRAMES[id].src}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <div class="eyebrow" style={{ marginTop: '6px' }}>Styl nicku ({l.nicks.length}/{NICK_IDS.length})</div>
      <ul class="lookgrid nicks">
        {NICK_IDS.map(id => {
          const have = l.nicks.includes(id);
          const on = l.nick === id;
          const gems = NICKS[id].gems;
          return (
            <li key={id} class={`${have ? '' : 'shop'}${on ? ' on' : ''}`}>
              <button disabled={on} onClick={() => (have ? game.setNick(id) : toShop())} aria-pressed={on}>
                <Nick name={game.s.name || 'Kowal'} ns={id} class="lk-nick" />
                <b>{NICKS[id].n}</b>
                <small>{on ? 'wybrany' : have ? 'wybierz' : gems ? price(gems) : NICKS[id].src}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <button class="btn" onClick={close}>Zamknij</button>
    </>
  );
}
