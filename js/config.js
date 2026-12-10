// Supabase kapcsolat. A "publishable" kulcs nyilvános (böngészőbe való),
// a védelmet az adatbázis Row Level Security szabályai adják.
// A secret / service_role kulcsot SOHA ne írd ide!
// Ha mindkét érték üres, az oldal DEMÓ módban fut: minden adat csak az adott böngészőben tárolódik.
export const SUPABASE_URL = 'https://ubttdjlfayxoyyqzfcat.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_a4jCSBYdyUHNyp7EGJtFqQ_6fgxqT7c';
