import Link from 'next/link';
import { api, n, qs, scopeOf, fmtNum, fmtCost, fmtDate, fmtTime, fmtDayLabel, fmtMinutes, cleanTitle, deviceLabel, relPath, initials, isDevice } from '../../lib/api';
import { Shell, PageHead, Card, Kpi, Empty, DeviceTag, ProjectTag } from '../ui';
import { PrintButton } from '../client';
import { IconDollar, IconChat, IconUsers, IconFolder, IconDownload, IconPrint, IconBolt } from '../icons';

export const dynamic = 'force-dynamic';

// Durations are Arabic text ("11 س 16 د"); keep them right-to-left even inside number (LTR) cells.
const Dur = ({ m }) => <bdi dir="rtl" style={{ direction: 'rtl' }}>{fmtMinutes(m)}</bdi>;
const FILTERS = ['user', 'account', 'device', 'project'];
const cairoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const shift = (day, d) => new Date(Date.parse(day + 'T12:00:00Z') + d * 86400000).toISOString().slice(0, 10);
const dayName = day => new Date(day + 'T12:00:00Z').toLocaleDateString('ar-EG', { weekday: 'long', timeZone: 'UTC' });

function presets() {
  const t = cairoToday();
  const monthStart = t.slice(0, 8) + '01';
  const prevMonthEnd = shift(monthStart, -1);
  return [
    ['اليوم', t, t],
    ['أمس', shift(t, -1), shift(t, -1)],
    ['آخر 7 أيام', shift(t, -6), t],
    ['هذا الشهر', monthStart, t],
    ['الشهر الماضي', prevMonthEnd.slice(0, 8) + '01', prevMonthEnd],
  ];
}

export default async function Reports({ searchParams }) {
  const params = await searchParams;
  const scope = scopeOf(params);
  const today = cairoToday();
  const from = params.from || today, to = params.to || from;
  const f = Object.fromEntries(FILTERS.map(k => [k, params[k] || '']));
  const r = await api(`/api/report${qs({ from, to, org: scope.org, ...f })}`);
  const o = r.options;
  const keep = { org: scope.org, from, to, ...f };
  const link = over => `/reports${qs({ ...keep, ...over })}`;
  const t = r.totals;
  const period = r.from === r.to ? `${dayName(r.from)} ${fmtDayLabel(r.from)}` : `من ${fmtDayLabel(r.from)} إلى ${fmtDayLabel(r.to)}`;
  const devName = k => o.users.find(u => u.key === k)?.name || k;

  return (
    <Shell active="reports" scope={scope} path="/reports" extra={{ from, to, ...f }} showRange={false}>
      <PageHead title="تقرير العمل" sub={<>{period}{r.truncated && ' · أول 5000 جلسة فقط'}</>}
        actions={<>
          <PrintButton icon={<IconPrint />} />
          <a className="btn" href={`/export${qs({ type: 'report', from: r.from, to: r.to, org: scope.org, ...f })}`}><IconDownload />Excel</a>
        </>} />

      <form className="card report-filters no-print" action="/reports">
        {scope.org && <input type="hidden" name="org" value={scope.org} />}
        <div className="presets">
          {presets().map(([label, a, b]) => (
            <Link key={label} className={`chip${a === r.from && b === r.to ? ' on' : ''}`} href={link({ from: a, to: b })}>{label}</Link>
          ))}
        </div>
        <div className="filter-grid">
          <label>من<input className="input" type="date" name="from" defaultValue={r.from} max={today} /></label>
          <label>إلى<input className="input" type="date" name="to" defaultValue={r.to} max={today} /></label>
          <label>المطوّر
            <select className="input" name="user" defaultValue={f.user}>
              <option value="">الكل</option>
              {o.users.map(u => <option key={u.key} value={u.key}>{u.name}</option>)}
            </select>
          </label>
          <label>المشروع
            <select className="input" name="project" defaultValue={f.project}>
              <option value="">الكل</option>
              {o.projects.map(p => <option key={p} value={p}>{p === '(unknown)' ? 'بدون مشروع' : p}</option>)}
            </select>
          </label>
          <label>الجهاز
            <select className="input" name="device" defaultValue={f.device}>
              <option value="">الكل</option>
              {o.devices.map(d => <option key={d.key} value={d.key}>{deviceLabel(d)}{d.person ? ` — ${d.person}` : ''}</option>)}
            </select>
          </label>
          <label>الحساب
            <select className="input" name="account" defaultValue={f.account}>
              <option value="">الكل</option>
              {o.accounts.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
        </div>
        <div className="toolbar">
          <button className="btn primary" type="submit">عرض التقرير</button>
          {FILTERS.some(k => f[k]) && <Link className="btn" href={`/reports${qs({ org: scope.org, from: r.from, to: r.to })}`}>مسح الفلاتر</Link>}
          {f.user && <Link className="chip" href={link({ user: '' })}>{devName(f.user)} ✕</Link>}
          {f.project && <Link className="chip" href={link({ project: '' })}><span className="ltr">{f.project}</span> ✕</Link>}
          {f.device && <Link className="chip" href={link({ device: '' })}><span className="ltr">{deviceLabel({ host: f.device.split('|')[0], os_user: f.device.split('|')[1] })}</span> ✕</Link>}
          {f.account && <Link className="chip" href={link({ account: '' })}><span className="ltr">{f.account}</span> ✕</Link>}
        </div>
      </form>

      <div className="kpis">
        <Kpi hero icon={IconBolt} label="وقت العمل التقريبي" value={<Dur m={t.active_minutes} />} note="مجموع فترات النشاط المتواصل" />
        <Kpi icon={IconUsers} label="المطوّرون" value={fmtNum(t.developers)} note={<><span className="num">{fmtNum(t.projects)}</span> مشروع</>} />
        <Kpi icon={IconChat} label="الرسائل" value={fmtNum(t.prompts)} note={<><span className="num">{fmtNum(t.sessions)}</span> جلسة</>} />
        <Kpi icon={IconFolder} label="تعديلات على الملفات" value={fmtNum(t.edits)} note={<><span className="num">{fmtNum(t.commands)}</span> أمر منفّذ</>} />
        <Kpi icon={IconDollar} label="التكلفة" value={fmtCost(t.cost_usd)} note={<><span className="num">{fmtNum(t.requests)}</span> طلب</>} />
      </div>

      {!r.developers.length ? <Card><Empty>لا يوجد نشاط في هذه الفترة بهذه الفلاتر</Empty></Card>
        : r.developers.map(d => <DeveloperReport key={d.key} d={d} scope={scope} link={link} multiDay={r.from !== r.to} />)}
    </Shell>
  );
}

function DeveloperReport({ d, scope, link, multiDay }) {
  const unknown = isDevice(d.key) && d.name === d.key;
  return (
    <section className="card report-dev">
      <div className="report-dev-head">
        <span className={`avatar lg${unknown ? ' unknown' : ''}`}>{unknown ? '?' : initials(d.name)}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 dir="auto"><Link href={link({ user: d.key })}>{d.name}</Link></h2>
          <div className="report-tags">
            {d.accounts.map(a => <Link key={a} className="pill ltr" href={link({ account: a })}>{a}</Link>)}
            {d.devices.map(x => <DeviceTag key={x.key} d={x} scope={{ org: scope.org }} link={false} />)}
          </div>
        </div>
        <div className="report-stats">
          <div><b className="num">{<Dur m={d.active_minutes} />}</b><span>وقت العمل</span></div>
          <div><b className="num">{fmtNum(d.projects.length)}</b><span>مشروع</span></div>
          <div><b className="num">{fmtNum(d.prompts)}</b><span>رسالة</span></div>
          <div><b className="num">{fmtNum(d.edits)}</b><span>تعديل ملف</span></div>
          <div><b className="num">{fmtNum(d.commands)}</b><span>أمر</span></div>
          <div><b className="num">{n(d.requests) ? fmtCost(d.cost_usd) : '—'}</b><span>التكلفة</span></div>
        </div>
      </div>

      {multiDay && d.days.length > 0 && (
        <div className="report-days">
          {d.days.map(day => (
            <details key={day.day} className="day-chip">
              <summary><b><bdi dir="ltr">{fmtDayLabel(day.day)}</bdi></b> · <Dur m={day.active_minutes} /> · <bdi>{fmtNum(day.sessions.length)} جلسة</bdi></summary>
              <ul>{day.sessions.map(s => <li key={s.session_id}><Link href={`/sessions/${s.session_id}`} dir="auto">{cleanTitle(s.title) || 'جلسة بدون عنوان'}</Link> <span className="faint ltr">{s.project}</span></li>)}</ul>
            </details>
          ))}
        </div>
      )}

      <div className="report-projects">
        {d.projects.map(p => <ProjectReport key={p.name} p={p} scope={scope} multiDevice={d.devices.length > 1} />)}
      </div>
    </section>
  );
}

function ProjectReport({ p, scope, multiDevice }) {
  const devices = Object.fromEntries(p.devices.map(x => [x.key, x]));
  return (
    <details className="report-proj">
      <summary>
        <span className="report-proj-name">{p.name === '(unknown)' ? <span className="faint">بدون مشروع</span> : <ProjectTag name={p.name} scope={scope} />}</span>
        <span className="report-proj-meta">
          <span><b className="num">{<Dur m={p.active_minutes} />}</b></span>
          <span><b className="num">{fmtNum(p.sessions.length)}</b> جلسة</span>
          <span><b className="num">{fmtNum(p.prompts)}</b> رسالة</span>
          <span><b className="num">{fmtNum(p.edits)}</b> تعديل في <b className="num">{fmtNum(p.files.length)}</b> ملف</span>
          <span><b className="num">{fmtNum(p.commands)}</b> أمر</span>
          {p.failed > 0 && <span className="pill bad">{fmtNum(p.failed)} خطوة فشلت</span>}
        </span>
        <span className="report-proj-devices">{p.devices.map(x => <DeviceTag key={x.key} d={x} link={false} />)}</span>
      </summary>

      <div className="report-proj-body">
        <table className="report-sessions">
          <thead><tr><th>ما اشتغل عليه</th>{multiDevice && <th>الجهاز</th>}<th>الوقت</th><th className="n">رسائل</th><th className="n">تعديلات</th><th className="n">أوامر</th><th className="n">التكلفة</th></tr></thead>
          <tbody>
            {p.sessions.map(s => (
              <tr key={s.session_id}>
                <td className="wrap"><Link className="row-link clamp" href={`/sessions/${s.session_id}`} dir="auto">{cleanTitle(s.title) || <span className="faint">جلسة بدون عنوان</span>}</Link>
                  {s.git_branch && <small className="faint ltr"> · {s.git_branch}</small>}</td>
                {multiDevice && <td><DeviceTag d={devices[s.device]} link={false} /></td>}
                <td className="faint nowrap"><span dir="ltr">{fmtDate(s.started_at)} → {fmtTime(s.last_activity)}</span></td>
                <td className="n num">{fmtNum(s.prompts)}</td>
                <td className="n num">{fmtNum(s.edits)}</td>
                <td className="n num">{fmtNum(s.commands)}</td>
                <td className="n num">{s.requests ? fmtCost(s.cost_usd) : <span className="faint">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {p.files.length > 0 && (
          <details className="report-files">
            <summary>الملفات التي عدّلها Claude ({fmtNum(p.files.length)})</summary>
            <ul>{p.files.map(fl => <li key={fl.path}><span className="ltr" dir="ltr">{relPath(fl.path, p.dirs)}</span> <span className="pill">×{fmtNum(fl.edits)}</span></li>)}</ul>
          </details>
        )}
      </div>
    </details>
  );
}
