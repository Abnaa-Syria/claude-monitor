import Link from 'next/link';
import { api, fmtNum, fmtAgo, href, scopeOf, deviceLabel } from '../../lib/api';
import { Shell, PageHead, Card, Empty } from '../ui';
import { setDevicePerson } from '../actions';

export const dynamic = 'force-dynamic';

export default async function Devices({ searchParams }) {
  const scope = scopeOf(await searchParams);
  const { devices } = await api('/api/devices');
  // An account used from more than one machine is probably shared between people.
  const perAccount = {};
  for (const d of devices) for (const a of String(d.accounts || '').split(', ').filter(Boolean)) perAccount[a] = (perAccount[a] || 0) + 1;
  const shared = d => String(d.accounts || '').split(', ').some(a => perAccount[a] > 1);
  const unnamedShared = devices.filter(d => shared(d) && !d.person).length;

  return (
    <Shell active="devices" scope={scope} path="/devices" showScope={false}>
      <PageHead title="الأجهزة" sub="اكتب اسم صاحب كل جهاز، فتظهر التقارير باسم الشخص حتى لو كان أكثر من شخص يعملون على نفس الحساب" />
      {unnamedShared > 0 && (
        <div className="note">يوجد <b className="num">{fmtNum(unnamedShared)}</b> جهاز على حسابات مشتركة بين أكثر من جهاز ولم يُكتب اسم صاحبها بعد. هذه أهم الأجهزة التي تحتاج تسمية.</div>
      )}
      <Card pad={false}>
        {!devices.length ? <Empty>لم يظهر أي جهاز بعد</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>الجهاز</th><th>الحسابات المستخدمة عليه</th><th>صاحب الجهاز</th><th className="n">المشاريع</th><th className="n">الجلسات</th><th>آخر نشاط</th></tr></thead>
              <tbody>
                {devices.map(d => {
                  const key = `${d.host}|${d.os_user}`;
                  return (
                    <tr key={key}>
                      <td><Link className="row-link ltr" href={href('/reports', scope, { device: key })}>{deviceLabel(d)}</Link>
                        {d.orgs && <div className="faint" style={{ fontSize: 12 }}>{d.orgs}</div>}</td>
                      <td className="wrap">
                        {String(d.accounts || '').split(', ').filter(Boolean).map(a => (
                          <div key={a} className="ltr" style={{ fontSize: 13 }}>{a}{perAccount[a] > 1 && <span className="pill warn" style={{ marginInlineStart: 6 }}>مشترك · {perAccount[a]} أجهزة</span>}</div>
                        ))}
                        {!d.accounts && <span className="faint">—</span>}
                      </td>
                      <td>
                        <form action={setDevicePerson} className="inline-form">
                          <input type="hidden" name="host" value={d.host} />
                          <input type="hidden" name="os_user" value={d.os_user} />
                          <input className="input" name="person" defaultValue={d.person || ''} placeholder="مثال: أحمد محمد" style={{ width: 170 }} />
                          <button className="btn sm" type="submit">حفظ</button>
                        </form>
                      </td>
                      <td className="n num">{fmtNum(d.projects)}</td>
                      <td className="n num">{fmtNum(d.sessions)}</td>
                      <td className="faint">{fmtAgo(d.last_activity)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="كيف تُستخدم الأسماء؟">
        <ol className="steps">
          <li>الجهاز الذي له اسم صاحب: كل جلساته تُنسب لهذا الشخص في كل الصفحات والتقارير، مهما كان الحساب المستخدم.</li>
          <li>الجهاز بدون اسم: جلساته تُنسب للحساب (أو لاسم الحساب من صفحة الإعدادات).</li>
          <li>لو شخص واحد يستخدم أكثر من جهاز، اكتب نفس الاسم على أجهزته كلها فتُجمع في مكان واحد.</li>
        </ol>
      </Card>
    </Shell>
  );
}
