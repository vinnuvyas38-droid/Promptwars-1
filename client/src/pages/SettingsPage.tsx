import { useState } from 'react';
import { Save } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { GlobalSettings } from '../types';
import { Button, GlassCard, Switch } from '../components/ui/primitives';

const DEFAULT_SETTINGS: GlobalSettings = {
  rainfallThresholdMm: 65,
  windThresholdKmh: 55,
  autoApproveMaxRiskScore: 45,
  requireHumanApprovalForCritical: false,
  orchestratorEnabled: true,
  notificationsEnabled: true,
  soundAlertsEnabled: false,
  weatherPollIntervalSec: 180,
};

export function SettingsPage() {
  const { settings, saveSettings } = useAppData();
  const [draft, setDraft] = useState<GlobalSettings | null>(null);
  const [saving, setSaving] = useState(false);

  const form = draft ?? settings ?? DEFAULT_SETTINGS;

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Settings &amp; Guardrails</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Configure weather trigger thresholds, autonomous approval limits, and notification rules.
        </p>
      </div>

      <GlassCard className="p-6 space-y-5">
        <h2 className="text-sm font-bold border-b border-slate-200/50 dark:border-slate-800 pb-3">
          Weather &amp; Hazard Thresholds
        </h2>
        <div className="grid sm:grid-cols-2 gap-5 text-xs">
          <div className="space-y-2 block">
            <label htmlFor="rainfall-slider" className="flex justify-between">
              <span>Rainfall Flood Trigger (mm)</span>
              <span className="font-mono font-bold text-cyan-400">{form.rainfallThresholdMm} mm</span>
            </label>
            <input
              id="rainfall-slider"
              type="range"
              min={20}
              max={200}
              value={form.rainfallThresholdMm}
              onChange={(e) => setDraft({ ...form, rainfallThresholdMm: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="space-y-2 block">
            <label htmlFor="wind-slider" className="flex justify-between">
              <span>Wind Storm Trigger (km/h)</span>
              <span className="font-mono font-bold text-violet-400">{form.windThresholdKmh} km/h</span>
            </label>
            <input
              id="wind-slider"
              type="range"
              min={25}
              max={150}
              value={form.windThresholdKmh}
              onChange={(e) => setDraft({ ...form, windThresholdKmh: Number(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </div>
        </div>
      </GlassCard>

      <GlassCard className="p-6 space-y-5">
        <h2 className="text-sm font-bold border-b border-slate-200/50 dark:border-slate-800 pb-3">
          Autonomous Dispatch &amp; Approval Rules
        </h2>

        <label className="space-y-2 block text-xs">
          <div className="flex justify-between">
            <span>Auto-Approve Maximum Route Risk Score</span>
            <span className="font-mono font-bold text-emerald-400">{form.autoApproveMaxRiskScore} / 100</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={form.autoApproveMaxRiskScore}
            onChange={(e) => setDraft({ ...form, autoApproveMaxRiskScore: Number(e.target.value) })}
            className="w-full accent-emerald-400"
          />
          <p className="text-[11px] text-slate-400">
            Orders scoring above this threshold are held in &ldquo;Proposed&rdquo; for human command approval.
          </p>
        </label>

        <div className="space-y-3.5 pt-2">
          <Switch
            checked={form.orchestratorEnabled}
            onChange={(v) => setDraft({ ...form, orchestratorEnabled: v })}
            label="Enable autonomous Orchestrator loop"
          />
          <div />
          <Switch
            checked={form.requireHumanApprovalForCritical}
            onChange={(v) => setDraft({ ...form, requireHumanApprovalForCritical: v })}
            label="Always require human sign-off for Critical priority orders"
          />
          <div />
          <Switch
            checked={form.notificationsEnabled}
            onChange={(v) => setDraft({ ...form, notificationsEnabled: v })}
            label="Enable live toast & alert notifications"
          />
        </div>

        <div className="pt-3 flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </GlassCard>
    </div>
  );
}
