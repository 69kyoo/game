// =====================================================================
//  Hálózat — a többjátékos udvar élő csatornája (Supabase Realtime).
//  Vendég mód: nincs belépés, csak a nyilvános kulccsal csatlakozunk egy
//  broadcast csatornára. Semmi nem kerül adatbázisba.
//  Ha a config.js üres, HELYI mód: csak az ugyanebben a böngészőben nyitott
//  fülek látják egymást (BroadcastChannel) — teszteléshez.
// =====================================================================
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const CHANNEL = 'apex-lobby';

export async function createApi() {
  if (!(SUPABASE_URL && SUPABASE_KEY)) return localApi();
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  // vendég: nincs munkamenet, nem kell semmit tárolni
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    mode: 'live',
    lobby(me, { onState, onEvent, onLeave }) {
      const ch = sb.channel(CHANNEL, { config: { broadcast: { self: false }, presence: { key: me.id } } });
      ch.on('broadcast', { event: 'st' }, ({ payload }) => onState?.(payload))
        .on('broadcast', { event: 'ev' }, ({ payload }) => onEvent?.(payload))
        .on('presence', { event: 'leave' }, ({ key }) => onLeave?.(key))
        .subscribe(status => { if (status === 'SUBSCRIBED') ch.track({ id: me.id, at: Date.now() }); });
      return {
        state: p => ch.send({ type: 'broadcast', event: 'st', payload: p }),
        event: p => ch.send({ type: 'broadcast', event: 'ev', payload: p }),
        leave: () => { ch.untrack().catch(() => {}); sb.removeChannel(ch); },
      };
    },
  };
}

function localApi() {
  return {
    mode: 'demo',
    lobby(me, { onState, onEvent, onLeave }) {
      const bc = 'BroadcastChannel' in self ? new BroadcastChannel(CHANNEL) : null;
      if (bc) bc.onmessage = ({ data: d }) => {
        if (d.t === 'st') onState?.(d.p);
        if (d.t === 'ev') onEvent?.(d.p);
        if (d.t === 'leave') onLeave?.(d.id);
      };
      return {
        state: p => bc?.postMessage({ t: 'st', p }),
        event: p => bc?.postMessage({ t: 'ev', p }),
        leave: () => { bc?.postMessage({ t: 'leave', id: me.id }); bc?.close(); },
      };
    },
  };
}
