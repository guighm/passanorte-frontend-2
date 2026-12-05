export function localDateTime(iso: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
  const part = (name: string) => parts.find(p=>p.type===name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}`;
}
export function zonedISO(local: string, timezone: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(local)) throw new Error('Informe uma data e hora válidas.');
  const normalized = local.length===16 ? local+':00' : local;
  const nominal = Date.parse(normalized+'Z');
  if (!Number.isFinite(nominal) || new Date(nominal).toISOString().slice(0,19)!==normalized) throw new Error('Informe uma data e hora válidas.');
  const offsets = new Set<number>();
  for (let hours=-36;hours<=36;hours+=6) {
    const instant = nominal+hours*3600000;
    offsets.add(Date.parse(localDateTime(new Date(instant).toISOString(),timezone)+'Z')-instant);
  }
  const candidates = [...offsets].map(offset=>new Date(nominal-offset).toISOString()).filter(iso=>localDateTime(iso,timezone)===normalized);
  if (candidates.length!==1) throw new Error(candidates.length ? 'Este horário é ambíguo na mudança de fuso. Escolha outro horário.' : 'Este horário não existe no fuso configurado. Escolha outro horário.');
  return candidates[0];
}
export function displayDate(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('pt-BR',{timeZone:timezone,dateStyle:'short',timeStyle:'short'}).format(new Date(iso));
}
