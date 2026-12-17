/**
 * Contas da linha do tempo da agenda. Horários em minutos do dia no salão
 * (14:30 = 870), que são fáceis de somar, comparar e virar altura na tela.
 */
export interface Span {
  start: number;
  end: number;
}

/** Faixa que a administradora vê; cresce se houver atendimento fora dela. */
export const DAY_START = 8 * 60;
export const DAY_END = 21 * 60;

/** Fim do expediente das clientes (igual a backend/src/appointments/business-hours.ts). */
export const CLOSING_TIME = 18 * 60;

/** Intervalo entre os horários oferecidos à administradora. */
export const SLOT_STEP = 15;

/** Minutos desde a meia-noite de `date` no salão. Passa de 1440 se for no dia seguinte. */
export function minutesOf(isoInstant: string, date: string): number {
  return (Date.parse(isoInstant) - Date.parse(`${date}T00:00:00-03:00`)) / 60_000;
}

/** 870 → "14:30". */
export function formatMinutes(minutes: number): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(Math.floor(minutes % 60))}`;
}

/** "14:30" → 870. */
export function parseMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** 435 → "7h15"; 45 → "45 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}h${rest ? String(rest).padStart(2, '0') : ''}`;
}

/** Encostar (fim de um = início do outro) não é sobrepor. */
export const overlaps = (a: Span, b: Span) => a.start < b.end && a.end > b.start;

const byStart = (a: Span, b: Span) => a.start - b.start || b.end - a.end;

/** Faixa do dia que contém tudo, arredondada para horas cheias. */
export function dayRange(spans: Span[]): Span {
  const start = Math.min(DAY_START, ...spans.map((s) => s.start));
  const end = Math.max(DAY_END, ...spans.map((s) => s.end));
  return { start: Math.floor(start / 60) * 60, end: Math.ceil(end / 60) * 60 };
}

/** Trechos de `range` que nenhum dos `busy` ocupa. */
export function freeGaps(busy: Span[], range: Span): Span[] {
  const gaps: Span[] = [];
  let cursor = range.start;
  for (const span of [...busy].sort(byStart)) {
    if (span.start > cursor) gaps.push({ start: cursor, end: Math.min(span.start, range.end) });
    cursor = Math.max(cursor, span.end);
    if (cursor >= range.end) break;
  }
  if (cursor < range.end) gaps.push({ start: cursor, end: range.end });
  return gaps;
}

const PX_PER_MINUTE = 2.6; // 15 min = 39px, o mínimo confortável para o dedo
const LONG_GAP_MINUTES = 60;
const LONG_GAP_PX = 52;

/**
 * Converte minutos em altura. Os atendimentos são proporcionais à duração; só
 * os vãos livres com mais de uma hora encolhem, para a rolagem não ficar longa.
 */
export function createScale(gaps: Span[], range: Span) {
  const longGaps = gaps.filter((gap) => gap.end - gap.start > LONG_GAP_MINUTES);

  const y = (minutes: number) => {
    let px = (minutes - range.start) * PX_PER_MINUTE;
    for (const gap of longGaps) {
      if (minutes <= gap.start) break;
      const duration = gap.end - gap.start;
      const passed = Math.min(minutes, gap.end) - gap.start;
      px -= passed * (PX_PER_MINUTE - LONG_GAP_PX / duration);
    }
    return px;
  };

  return { y, height: y(range.end) };
}

/** Posição horizontal: porcentagem da largura mais um ajuste em px. */
interface Area {
  left: [percent: number, px: number];
  width: [percent: number, px: number];
}

export interface Placed<T> {
  item: T;
  left: string;
  width: string;
  /** 0 = direto na agenda; 1 = dentro de outro atendimento... */
  depth: number;
  /** Trecho do bloco que os encaixes não cobrem, onde vai o texto. */
  label: Span;
}

const COLUMN_GAP = 6;

const css = ([percent, px]: [number, number]) => `calc(${percent}% + ${px}px)`;

const shrink = ({ left, width }: Area, inset: number): Area => ({
  left: [left[0], left[1] + inset],
  width: [width[0], width[1] - 2 * inset],
});

function column({ left, width }: Area, index: number, count: number): Area {
  const percent = width[0] / count;
  const px = (width[1] - COLUMN_GAP * (count - 1)) / count;
  return {
    left: [left[0] + percent * index, left[1] + (px + COLUMN_GAP) * index],
    width: [percent, px],
  };
}

/** Separa a lista (em ordem de início) em grupos que se sobrepõem em cadeia. */
function clusters<T extends Span>(items: T[]): T[][] {
  const groups: T[][] = [];
  let groupEnd = -Infinity;
  for (const item of [...items].sort(byStart)) {
    if (item.start >= groupEnd) groups.push([]);
    groups[groups.length - 1].push(item);
    groupEnd = Math.max(groupEnd, item.end);
  }
  return groups;
}

/**
 * Posiciona os atendimentos: o encaixe fica DENTRO do bloco que ele sobrepõe.
 * Só vão lado a lado quando um cobriria o texto do outro (ex: mãe e filha no
 * mesmo horário e com a mesma duração).
 *
 * minLabel: minutos livres de que o bloco de fora precisa para caber o texto.
 */
export function arrange<T extends Span>(items: T[], { minLabel, inset }: { minLabel: number; inset: number }): Placed<T>[] {
  const place = (item: T, area: Area, depth: number, label: Span): Placed<T> => ({
    item,
    left: css(area.left),
    width: css(area.width),
    depth,
    label,
  });

  const arrangeIn = (list: T[], area: Area, depth: number): Placed<T>[] =>
    clusters(list).flatMap((cluster) => {
      const [host, ...inside] = cluster;
      const needed = Math.min(minLabel, host.end - host.start);
      const label = freeGaps(inside, host).find((gap) => gap.end - gap.start >= needed);
      if (label) {
        return [place(host, area, depth, label), ...arrangeIn(inside, shrink(area, inset), depth + 1)];
      }

      const columns: T[][] = [];
      for (const item of cluster) {
        const free = columns.find((items) => items[items.length - 1].end <= item.start);
        if (free) free.push(item);
        else columns.push([item]);
      }
      return columns.flatMap((items, index) =>
        items.map((item) => place(item, column(area, index, columns.length), depth, item)),
      );
    });

  return arrangeIn(items, { left: [0, 0], width: [100, 0] }, 0);
}

/**
 * Horários para um serviço: livres e os que sobrepõem outro atendimento
 * (encaixes). Horário bloqueado não entra em nenhum dos dois.
 */
export function listSlots(
  duration: number,
  { busy, blocked, notBefore }: { busy: Span[]; blocked: Span[]; notBefore: number },
) {
  const free: number[] = [];
  const overlapping: number[] = [];
  for (let start = DAY_START; start + duration <= DAY_END; start += SLOT_STEP) {
    const slot = { start, end: start + duration };
    if (start < notBefore || blocked.some((b) => overlaps(slot, b))) continue;
    (busy.some((b) => overlaps(slot, b)) ? overlapping : free).push(start);
  }
  return { free, overlapping };
}
