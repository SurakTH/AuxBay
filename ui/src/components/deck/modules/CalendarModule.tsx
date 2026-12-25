import React, { useMemo, useState } from 'react';
import { IconChevronLeft, IconChevronRight, IconPlus, IconTrash } from '../../icons/HardwareIcons';
import type { DeadlineItem } from '../../../types/dashboard';

interface CalendarModuleProps {
  deadlines: DeadlineItem[];
  onDeadlinesChange: (next: DeadlineItem[]) => void;
}

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function diffDays(dateIso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateIso}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export const CalendarModule: React.FC<CalendarModuleProps> = ({ deadlines, onDeadlinesChange }) => {
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState(todayIso);

  const markedDates = useMemo(() => new Set(deadlines.map((d) => d.dateIso)), [deadlines]);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const arr: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(d);
    return arr;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const addDeadline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dateIso) return;
    onDeadlinesChange(
      [...deadlines, { id: `dl-${Date.now()}`, title: title.trim(), dateIso }].sort((a, b) =>
        a.dateIso.localeCompare(b.dateIso),
      ),
    );
    setTitle('');
  };

  const monthTitle = new Date(viewYear, viewMonth, 1)
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    .toUpperCase();

  return (
    <div className="mod-split">
      <div className="oled-well" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button type="button" className="bezel-chip" style={{ height: 22 }} onClick={() => shiftMonth(-1)}>
            <IconChevronLeft size={12} />
          </button>
          <span className="silkscreen" style={{ color: 'var(--ink-primary)' }}>{monthTitle}</span>
          <button type="button" className="bezel-chip" style={{ height: 22 }} onClick={() => shiftMonth(1)}>
            <IconChevronRight size={12} />
          </button>
        </div>

        <div className="cal-grid">
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal-head">{w}</span>
          ))}
          {cells.map((day, idx) => {
            if (day === null) return <span key={`e-${idx}`} />;
            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isToday = iso === todayIso;
            const hasEvent = markedDates.has(iso);
            return (
              <span key={iso} className={`cal-day${isToday ? ' today' : ''}${hasEvent ? ' marked' : ''}`}>
                {day}
              </span>
            );
          })}
        </div>
      </div>

      <div className="panel-col">
        <div className="module-head" style={{ marginBottom: 2 }}>
          <span className="silkscreen">
            <span className="led-pip on" />
            <span>11B //</span>
            <strong>COUNTDOWNS ({deadlines.length})</strong>
          </span>
        </div>

        <form onSubmit={addDeadline} style={{ display: 'grid', gridTemplateColumns: '1fr 126px auto', gap: 6 }}>
          <input className="hw-input" placeholder="Event / Deadline..." value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="hw-input mono" type="date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} />
          <button type="submit" className="keycap" style={{ height: 32 }}>
            <IconPlus size={13} />
          </button>
        </form>

        <div className="todo-scroll">
          {deadlines.length === 0 ? (
            <span className="silkscreen" style={{ paddingTop: 10 }}>NO UPCOMING EVENTS</span>
          ) : (
            deadlines.map((dl) => {
              const days = diffDays(dl.dateIso);
              const badge = days === 0 ? 'TODAY' : days > 0 ? `D-${days}` : `D+${Math.abs(days)}`;
              const color = days === 0 ? 'var(--accent)' : days > 0 ? 'var(--led-ok)' : 'var(--ink-silk)';
              return (
                <div key={dl.id} className="todo-row">
                  <span className="mono" style={{ fontSize: 11, fontWeight: 600, color, width: 48, flexShrink: 0 }}>
                    {badge}
                  </span>
                  <span style={{ flex: 1, fontSize: 12, color: 'var(--ink-primary)' }}>{dl.title}</span>
                  <span className="mono" style={{ fontSize: 10, color: 'var(--ink-silk)' }}>{dl.dateIso}</span>
                  <button
                    type="button"
                    className="macro-del"
                    style={{ position: 'static' }}
                    onClick={() => onDeadlinesChange(deadlines.filter((x) => x.id !== dl.id))}
                  >
                    <IconTrash size={12} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
