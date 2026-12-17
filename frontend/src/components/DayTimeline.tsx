import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Appointment, TimeBlock } from '../api/types';
import { formatPriceShort, formatTime, todayISO } from '../utils/format';
import { findOverlapping } from '../utils/overlap';
import { paymentLabel } from '../utils/payment';
import { formatPhone } from '../utils/phone';
import { arrange, createScale, dayRange, formatMinutes, freeGaps, minutesOf, SLOT_STEP } from '../utils/timeline';
import type { Span } from '../utils/timeline';
import { TONES, toneOf } from '../utils/tones';

const MIN_LABEL_MINUTES = 14; // uma linha de texto
const TWO_LINES_PX = 52;
const MIN_LABEL_DISTANCE_PX = 16;
const MIN_GAP_PX = 38;

type Item = Span & ({ appointment: Appointment; block?: never } | { block: TimeBlock; appointment?: never });

const keyOf = (item: Item) => (item.appointment ? `a${item.appointment.id}` : `b${item.block.id}`);

/** Hora atual, atualizada a cada minuto. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * Dia em linha do tempo: blocos na altura da duração, encaixes dentro do
 * atendimento que sobrepõem e vãos livres que abrem o agendamento. Tocar num
 * bloco mostra os detalhes e os botões, por cima do que estiver embaixo.
 */
export function DayTimeline({
  date,
  appointments,
  timeBlocks,
  onPickTime,
  renderActions,
  renderBlockActions,
}: {
  date: string;
  /** Sem os cancelados. */
  appointments: Appointment[];
  timeBlocks: TimeBlock[];
  onPickTime: (minutes: number) => void;
  renderActions: (appointment: Appointment) => ReactNode;
  renderBlockActions: (block: TimeBlock) => ReactNode;
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const nowRef = useRef<HTMLDivElement>(null);
  const instant = useNow();

  // Ao abrir o dia de hoje, vai direto para a hora atual.
  useEffect(() => {
    nowRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  const items: Item[] = [
    ...timeBlocks.map((block) => ({
      // Bloqueio pode atravessar a meia-noite: só a parte deste dia.
      start: Math.max(0, minutesOf(block.startsAt, date)),
      end: Math.min(24 * 60, minutesOf(block.endsAt, date)),
      block,
    })),
    ...appointments.map((appointment) => {
      const start = minutesOf(appointment.startsAt, date);
      return { start, end: start + appointment.durationMin, appointment };
    }),
  ];
  const overlapping = findOverlapping(appointments);

  const range = dayRange(items);
  const gaps = freeGaps(items, range);
  const { y, height } = createScale(gaps, range);

  const today = todayISO();
  const now = date === today ? minutesOf(instant.toISOString(), date) : null;
  const showNow = now !== null && now >= range.start && now <= range.end;

  // Vãos que ainda dá para agendar; hoje, a partir do próximo horário cheio.
  const nextSlot = now === null ? range.start : Math.ceil(now / SLOT_STEP) * SLOT_STEP;
  const openGaps = date < today
    ? []
    : gaps
        .map((gap) => {
          const start = Math.max(gap.start, nextSlot);
          // Vão encolhido (mais de 1h): a parte que falta pode ficar baixa demais para o texto.
          const top = Math.min(y(start), Math.max(y(gap.start), y(gap.end) - MIN_GAP_PX));
          return { start, end: gap.end, top, height: y(gap.end) - top };
        })
        .filter((gap) => gap.end - gap.start >= SLOT_STEP);

  // Horas na lateral: o início de cada bloco e vão, sem amontoar.
  const marks: { minutes: number; strong: boolean }[] = [];
  const candidates = [
    ...items.map((item) => ({ minutes: item.start, strong: !!item.appointment })),
    ...openGaps.map((gap) => ({ minutes: gap.start, strong: false })),
    { minutes: range.end, strong: false },
  ].sort((a, b) => a.minutes - b.minutes || Number(b.strong) - Number(a.strong));
  for (const mark of candidates) {
    const last = marks[marks.length - 1];
    if (last && y(mark.minutes) - y(last.minutes) < MIN_LABEL_DISTANCE_PX) continue;
    // O texto da hora fica 19px abaixo do início do bloco; some se a hora atual encostar nele.
    if (showNow && Math.abs(y(mark.minutes) + 19 - y(now)) < 20) continue;
    marks.push(mark);
  }

  return (
    <div style={{ ...styles.timeline, height }}>
      <div aria-hidden="true">
        {marks.map(({ minutes, strong }) => (
          <span key={minutes} style={{ ...styles.mark, ...(strong ? styles.strongMark : {}), top: y(minutes) + 9 }}>
            {formatMinutes(minutes)}
          </span>
        ))}
      </div>

      {showNow && (
        <div ref={nowRef} style={{ ...styles.now, top: y(now) }}>
          {formatMinutes(now)}
        </div>
      )}

      <div style={styles.lane}>
        {openGaps.map((gap) => (
          <button
            key={`g${gap.start}`}
            type="button"
            onClick={() => onPickTime(gap.start)}
            style={{ ...styles.gap, top: gap.top + 1, height: gap.height - 2 }}
          >
            + Livre das {formatMinutes(gap.start)} às {formatMinutes(gap.end)}
          </button>
        ))}

        {arrange(items, { minLabel: MIN_LABEL_MINUTES, inset: 10 }).map(({ item, left, width, depth, label }) => {
          const key = keyOf(item);
          const open = openKey === key;
          const { appointment, block } = item;
          const tone = TONES[appointment ? toneOf(appointment, overlapping.has(appointment.id)) : 'blocked'];
          const labelTop = y(label.start) + 1;
          const labelHeight = Math.max(y(label.end) - y(label.start) - 2, 24);
          const twoLines = labelHeight >= TWO_LINES_PX;

          const title = appointment
            ? `${appointment.client?.name || 'Cliente'}${appointment.status === 'completed' ? ' ✓' : ''}`
            : 'Bloqueado';
          const detail = appointment ? appointment.treatment.name : block.reason;

          return (
            <div key={key}>
              {/* O bloco colorido e o texto são irmãos: aberto, o texto passa por cima dos encaixes. */}
              <div
                style={{
                  ...styles.box,
                  ...tone,
                  left,
                  width,
                  zIndex: depth,
                  top: y(item.start) + 1,
                  height: Math.max(y(item.end) - y(item.start) - 2, 24),
                }}
              />
              <div
                style={{
                  ...styles.label,
                  color: tone.color,
                  left: open ? 0 : left,
                  width: open ? '100%' : width,
                  top: labelTop,
                  zIndex: open ? 20 : depth,
                  ...(open ? { ...tone, ...styles.openLabel } : {}),
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpenKey(open ? null : key)}
                  aria-expanded={open}
                  style={{ ...styles.toggle, height: open ? undefined : Math.min(labelHeight, 78), minHeight: Math.min(labelHeight, 44) }}
                >
                  <span style={styles.firstLine}>
                    <span style={open ? styles.wrap : styles.ellipsis}>
                      <strong style={{ fontWeight: 600 }}>{title}</strong>
                      {!twoLines && detail && ` · ${detail}`}
                    </span>
                    {appointment && <strong style={styles.price}>{formatPriceShort(appointment.chargedPrice)}</strong>}
                  </span>
                  {twoLines && detail && <span style={{ ...styles.detail, ...(open ? {} : styles.ellipsis) }}>{detail}</span>}
                </button>

                {open && (
                  <div style={styles.details}>
                    <span>
                      {formatTime((appointment ?? block).startsAt)} às{' '}
                      {appointment ? formatMinutes(item.end) : formatTime(block.endsAt)}
                      {appointment && ` · ${appointment.durationMin} min`}
                      {appointment && overlapping.has(appointment.id) && ' · Encaixe'}
                      {appointment?.status === 'completed' && ` · ${paymentLabel(appointment.paymentMethod)}`}
                    </span>
                    {appointment?.client?.phone && <span>{formatPhone(appointment.client.phone)}</span>}
                    {appointment?.notes && <span>Obs: {appointment.notes}</span>}
                    <div style={styles.actions}>{appointment ? renderActions(appointment) : renderBlockActions(block)}</div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  timeline: {
    position: 'relative' as const,
    isolation: 'isolate' as const,
  },
  mark: {
    position: 'absolute' as const,
    left: 0,
    fontSize: '0.8rem',
    lineHeight: '20px',
    color: 'var(--color-text-muted)',
  },
  strongMark: {
    fontWeight: 600,
    color: 'var(--color-text-main)',
  },
  now: {
    position: 'absolute' as const,
    left: '-4px',
    transform: 'translateY(-50%)',
    padding: '1px 5px',
    borderRadius: '6px',
    background: 'var(--color-primary)',
    color: '#FFFFFF',
    fontSize: '0.8rem',
    fontWeight: 600,
    zIndex: 1,
  },
  lane: {
    position: 'absolute' as const,
    top: 0,
    bottom: 0,
    left: '46px',
    right: 0,
  },
  gap: {
    position: 'absolute' as const,
    left: 0,
    width: '100%',
    border: '1.5px dashed rgba(192, 0, 0, 0.25)',
    borderRadius: 'var(--radius-md)',
    background: 'transparent',
    color: 'rgba(192, 0, 0, 0.6)',
    fontFamily: 'var(--font-family)',
    fontSize: '0.88rem',
    fontWeight: 500,
    cursor: 'pointer',
  },
  box: {
    position: 'absolute' as const,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderRadius: 'var(--radius-md)',
  },
  label: {
    position: 'absolute' as const,
  },
  openLabel: {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderRadius: 'var(--radius-md)',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
  },
  toggle: {
    display: 'flex',
    flexDirection: 'column' as const,
    width: '100%',
    padding: '8px 0.7rem 0', // alinha o nome com a hora na lateral
    border: 'none',
    background: 'none',
    color: 'inherit',
    fontFamily: 'var(--font-family)',
    fontSize: '0.9rem',
    lineHeight: 1.35,
    textAlign: 'left' as const,
    cursor: 'pointer',
  },
  firstLine: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '0.5rem',
    width: '100%',
  },
  ellipsis: {
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  wrap: {
    minWidth: 0,
  },
  price: {
    fontWeight: 600,
    whiteSpace: 'nowrap' as const,
  },
  detail: {
    fontSize: '0.83rem',
  },
  details: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.15rem',
    padding: '0 0.7rem 0.7rem',
    fontSize: '0.83rem',
  },
  actions: {
    display: 'flex',
    gap: '0.5rem',
    marginTop: '0.5rem',
  },
};
