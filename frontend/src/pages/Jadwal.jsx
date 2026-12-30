import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clock, CalendarDays } from 'lucide-react';
import LazyImage from '../components/LazyImage';
import LiveChatWidget from '../components/LiveChatWidget';
import { apiClient, getImageUrl } from '../utils/api';

const DAY_ORDER = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

function formatWeekRange(start, end) {
  if (!start || !end) return '';
  const fmt = (s) => {
    const raw = String(s).trim();
    const d = raw.includes('T') ? new Date(raw) : new Date(`${raw.slice(0, 10)}T12:00:00`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const a = fmt(start);
  const b = fmt(end);
  if (!a || !b) return '';
  return `${a} – ${b}`;
}

function getDayDateLabel(weekStart, dayIndex) {
  if (!weekStart) return '';
  const raw = String(weekStart).trim();
  const base = raw.includes('T') ? new Date(raw) : new Date(`${raw.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(base.getTime())) return '';
  base.setDate(base.getDate() + dayIndex);
  return base.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
}

function formatReleaseTime(item) {
  const ts = item.scheduled_release_at?.time;
  if (ts) {
    return new Date(ts * 1000).toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  const formatted = item.scheduled_release_at?.formatted;
  if (!formatted) return '';
  const match = formatted.match(/(\d{1,2}[.:]\d{2})/);
  return match ? match[1].replace('.', ':') : formatted;
}

function ScheduleCard({ item }) {
  const cover = getImageUrl(item.manga?.cover || item.manga?.thumbnail);
  const releaseTime = formatReleaseTime(item);

  return (
    <Link
      to={`/komik/${item.manga.slug}`}
      className="group flex gap-3 rounded-xl border-2 border-gray-900 bg-white p-3 shadow-nb-sm transition-all hover:-translate-x-[1px] hover:-translate-y-[1px] hover:bg-[#CAFF33]/40 hover:shadow-nb"
    >
      <div className="h-[4.5rem] w-[3.25rem] shrink-0 overflow-hidden rounded-lg border-2 border-gray-900 bg-gray-100 sm:h-20 sm:w-14">
        {cover ? (
          <LazyImage
            src={cover}
            alt={item.manga.title}
            className="h-full w-full object-cover"
            wrapperClassName="h-full w-full"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-gray-500">
            No cover
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display line-clamp-2 text-sm font-bold leading-snug text-gray-900 group-hover:text-[#6D4AFF]">
          {item.manga.title}
        </p>
        <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-gray-600">
          Ch. {item.chapter_number}
          {item.title ? ` — ${item.title}` : ''}
        </p>
        {releaseTime ? (
          <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-[#FFD43B] px-2 py-0.5 text-[11px] font-extrabold text-gray-900">
            <Clock className="h-3 w-3 shrink-0" aria-hidden />
            {releaseTime} WIB
          </p>
        ) : null}
      </div>
    </Link>
  );
}

function DaySection({ dayLabel, dateLabel, items, isToday }) {
  const isEmpty = items.length === 0;

  return (
    <section
      className={`rounded-2xl border-2 border-gray-900 transition-colors ${
        isToday ? 'bg-[#CAFF33]/35 shadow-nb' : 'bg-[#FBF8F1]'
      } ${isEmpty ? 'px-4 py-3 md:px-5 md:py-3.5' : 'p-4 md:p-5'}`}
    >
      <div className={`flex items-center gap-3 ${isEmpty ? '' : 'mb-4'}`}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-gray-900 md:text-base">
              {dayLabel}
            </h2>
            {isToday ? (
              <span className="nb-badge bg-[#6D4AFF] text-white shadow-nb-sm">
                Hari ini
              </span>
            ) : null}
            {!isEmpty ? (
              <span className="rounded-lg border-2 border-gray-900 bg-white px-2 py-0.5 text-[10px] font-extrabold text-gray-900">
                {items.length} chapter
              </span>
            ) : null}
          </div>
          {dateLabel ? (
            <p className="mt-0.5 text-xs font-semibold text-gray-600">{dateLabel}</p>
          ) : null}
        </div>
      </div>

      {isEmpty ? (
        <p className="text-sm font-medium text-gray-500 mt-1">Tidak ada jadwal</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <ScheduleCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}

function ScheduleSkeleton() {
  return (
    <div className="space-y-3">
      {DAY_ORDER.map((day) => (
        <div key={day} className="animate-pulse rounded-2xl border-2 border-gray-900 p-5 bg-[#FBF8F1]">
          <div className="mb-4 h-4 w-32 rounded bg-gray-200" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="h-20 rounded-xl bg-gray-200" />
            <div className="hidden h-20 rounded-xl bg-gray-200 sm:block" />
          </div>
        </div>
      ))}
    </div>
  );
}

const Jadwal = () => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [schedule, setSchedule] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await apiClient.getChapterSchedule(weekOffset);
        if (!cancelled) setSchedule(res);
      } catch (e) {
        if (!cancelled) setError(e?.message || 'Gagal memuat jadwal');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [weekOffset]);

  const dayLabels = schedule?.day_labels || {};
  const total = schedule?.total ?? 0;

  const todayKey = useMemo(() => {
    const jsDay = new Date().getDay();
    return DAY_ORDER[jsDay === 0 ? 6 : jsDay - 1];
  }, []);

  return (
    <div className="min-h-screen pb-24 pt-4 text-gray-900 md:pt-8">
      <Helmet>
        <title>Jadwal Rilis | KingKomik</title>
        <meta
          name="description"
          content="Jadwal rilis chapter komik mingguan — Senin sampai Minggu di KingKomik."
        />
      </Helmet>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="nb-card overflow-hidden">
          <div className="border-b-2 border-gray-900 bg-white px-6 py-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-gray-900 bg-[#CAFF33] shadow-nb-sm">
                  <CalendarDays className="h-6 w-6 text-gray-900" />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-[#6D4AFF] font-extrabold">
                    Release Schedule
                  </p>
                  <h1 className="font-display mt-0.5 text-2xl font-extrabold text-gray-900 md:text-3xl">
                    Jadwal Rilis
                  </h1>
                  <p className="mt-1 text-sm font-medium text-gray-600">
                    Daftar chapter terjadwal untuk minggu ini, minggu depan, dan seterusnya.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => w - 1)}
                  disabled={weekOffset <= 0}
                  className="nb-btn-white p-2 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Minggu sebelumnya"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="min-w-[11rem] flex-1 text-center text-sm font-extrabold text-gray-900 sm:flex-none sm:min-w-[14rem] rounded-xl border-2 border-gray-900 bg-[#FBF8F1] px-3 py-2">
                  {formatWeekRange(schedule?.week_start, schedule?.week_end) || 'Minggu Ini'}
                </div>
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => w + 1)}
                  className="nb-btn-white p-2"
                  aria-label="Minggu berikutnya"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                {weekOffset !== 0 ? (
                  <button
                    type="button"
                    onClick={() => setWeekOffset(0)}
                    className="nb-btn-lime px-3 py-2 text-xs"
                  >
                    Minggu ini
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="p-4 md:p-6 bg-white">
            {loading ? (
              <ScheduleSkeleton />
            ) : error ? (
              <p className="rounded-xl border-2 border-red-600 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                {error}
              </p>
            ) : total === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-gray-900/40 bg-[#FBF8F1] px-6 py-16 text-center">
                <CalendarDays className="mx-auto h-10 w-10 text-gray-900" />
                <p className="mt-3 font-display font-bold text-gray-900">Belum ada jadwal minggu ini</p>
                <p className="mt-1 text-sm font-medium text-gray-600">
                  Chapter dengan timer rilis akan tampil di sini sebelum jam tayang.
                </p>
              </div>
            ) : (
              <div className="space-y-3 md:space-y-4">
                {DAY_ORDER.map((dayKey, dayIndex) => {
                  const items = schedule?.days?.[dayKey] || [];
                  const isToday = dayKey === todayKey && weekOffset === 0;
                  return (
                    <DaySection
                      key={dayKey}
                      dayLabel={dayLabels[dayKey] || dayKey}
                      dateLabel={getDayDateLabel(schedule?.week_start, dayIndex)}
                      items={items}
                      isToday={isToday}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <LiveChatWidget />
    </div>
  );
};

export default Jadwal;
