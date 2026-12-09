import { useEffect, useState } from 'react';
import { call } from '../shared/api';
import type { ApRule, SignalConfig } from '../shared/types';
import { Action, Banner, errorText, useLoad } from '../shared/ui';

type Roles = { read: string[]; write: string[]; approve: string[] };
type Config = { apRules: ApRule[]; apLabel: string; signalConfig: SignalConfig; roles: Roles };

export function Settings() {
  const { data, error } = useLoad(() => call<Config>('getConfig'), []);
  const [cfg, setCfg] = useState<Config | null>(null);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  useEffect(() => { if (data) setCfg(data); }, [data]);
  if (error) return <Banner kind="error">{error}</Banner>;
  if (!cfg) return <p className="muted">Loading…</p>;

  const save = (key: keyof Config, value: unknown) => async () => {
    try { await call('saveConfig', { key, value }); setMsg({ kind: 'success', text: 'Saved.' }); } catch (e) { setMsg({ kind: 'error', text: errorText(e) }); }
  };
  const num = (v: string) => Math.max(1, Math.min(10, Math.round(Number(v) || 1)));
  const setRule = (i: number, p: Partial<ApRule>) => setCfg({ ...cfg, apRules: cfg.apRules.map((r, j) => (j === i ? { ...r, ...p } : r)) });

  return (
    <section>
      {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
      <div className="card">
        <h3>Action Priority table</h3>
        <Banner kind="warning">{cfg.apLabel}. Rules are checked top to bottom; the first rule whose minimums S, O and D all meet wins.</Banner>
        <table>
          <thead><tr><th>S ≥</th><th>O ≥</th><th>D ≥</th><th>AP</th><th /></tr></thead>
          <tbody>
            {cfg.apRules.map((r, i) => (
              <tr key={i}>
                {(['sMin', 'oMin', 'dMin'] as const).map((k) => <td key={k}><input type="number" min={1} max={10} aria-label={k} value={r[k]} onChange={(e) => setRule(i, { [k]: num(e.target.value) })} /></td>)}
                <td><select aria-label="AP" value={r.ap} onChange={(e) => setRule(i, { ap: e.target.value as ApRule['ap'] })}><option>H</option><option>M</option><option>L</option></select></td>
                <td><Action kind="subtle" onClick={() => setCfg({ ...cfg, apRules: cfg.apRules.filter((_, j) => j !== i) })}>Remove</Action></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="row" style={{ marginTop: 8 }}>
          <Action onClick={() => setCfg({ ...cfg, apRules: [...cfg.apRules, { sMin: 1, oMin: 1, dMin: 1, ap: 'L' }] })}>Add rule</Action>
          <Action kind="primary" onClick={save('apRules', cfg.apRules)}>Save AP table</Action>
        </div>
      </div>
      <div className="card">
        <h3>Risk-vs-reality thresholds</h3>
        <div className="row">
          {([['windowDays', 'Evidence window (days)'], ['minCount', 'Linked issues to flag O'], ['oUnderratedMax', 'Flag O at or below'], ['dOverratedMax', 'Flag D at or below']] as [keyof SignalConfig, string][]).map(([k, l]) => (
            <label key={k} className="row">{l}<input type="number" min={1} value={cfg.signalConfig[k]} onChange={(e) => setCfg({ ...cfg, signalConfig: { ...cfg.signalConfig, [k]: Math.max(1, Math.round(Number(e.target.value) || 1)) } })} /></label>
          ))}
        </div>
        <div style={{ marginTop: 8 }}><Action kind="primary" onClick={save('signalConfig', cfg.signalConfig)}>Save thresholds</Action></div>
      </div>
      <div className="card">
        <h3>Rovo search (Teamwork Graph)</h3>
        <p className="muted">Approved FMEA rows are indexed so Rovo Search and Chat can find them. An admin connects “Loop Closer FMEA” once in Atlassian Administration › Apps › Connected apps › Loop Closer › Connections.</p>
        <Action onClick={async () => {
          try {
            const r = await call<{ connected: boolean }>('publishAll');
            setMsg(r.connected ? { kind: 'success', text: 'Current revisions sent to Teamwork Graph.' } : { kind: 'error', text: 'Not connected yet. Ask an admin to connect the Loop Closer FMEA connector.' });
          } catch (e) { setMsg({ kind: 'error', text: errorText(e) }); }
        }}>Re-index approved FMEAs</Action>
      </div>
      <div className="card">
        <h3>Permissions</h3>
        <p className="muted">Comma-separated Jira group names. Empty means every licensed user. Site and Jira admins always pass.</p>
        {(['read', 'write', 'approve'] as const).map((k) => (
          <label key={k} className="row" style={{ marginBottom: 6 }}><span style={{ width: 70 }}>{k}</span>
            <input type="text" style={{ width: 360 }} value={cfg.roles[k].join(', ')} onChange={(e) => setCfg({ ...cfg, roles: { ...cfg.roles, [k]: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) } })} />
          </label>
        ))}
        <Action kind="primary" onClick={save('roles', cfg.roles)}>Save permissions</Action>
      </div>
    </section>
  );
}
