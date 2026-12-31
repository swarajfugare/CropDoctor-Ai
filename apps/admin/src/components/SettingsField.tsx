"use client";

import React from "react";

export interface SettingFieldDef {
  key: string;
  label: string;
  description: string;
  type: "text" | "textarea" | "number" | "boolean" | "select" | "multilang";
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}

export function SettingsField({
  def,
  value,
  defaultValue,
  onChange,
  onResetKey,
}: {
  def: SettingFieldDef;
  value: unknown;
  defaultValue: unknown;
  onChange: (next: unknown) => void;
  onResetKey?: () => void;
}) {
  const isModified = JSON.stringify(value) !== JSON.stringify(defaultValue);

  if (def.type === "boolean") {
    const checked = Boolean(value);
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          padding: "12px 14px",
          borderRadius: 12,
          border: "1px solid var(--border)",
          background: checked ? "#f4fbf5" : "#ffffff",
        }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: "0.94rem", display: "flex", alignItems: "center", gap: 8 }}>
            <span>{def.label}</span>
            {isModified && <span className="pill" style={{ fontSize: "0.7rem" }}>Modified</span>}
          </div>
          <div className="muted" style={{ fontSize: "0.82rem", marginTop: 2 }}>{def.description}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {isModified && onResetKey && (
            <button type="button" className="btn-outline btn-sm" onClick={onResetKey} title="Reset to default">
              Reset
            </button>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={def.label}
            onClick={() => onChange(!checked)}
            style={{
              width: 48,
              height: 26,
              borderRadius: 999,
              border: "none",
              padding: 3,
              cursor: "pointer",
              background: checked ? "var(--secondary)" : "#cbd5e1",
              display: "flex",
              alignItems: "center",
              justifyContent: checked ? "flex-end" : "flex-start",
              transition: "background 0.15s ease",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: "50%",
                background: "#ffffff",
                boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
              }}
            />
          </button>
        </div>
      </div>
    );
  }

  if (def.type === "multilang") {
    const selected = Array.isArray(value) ? (value as string[]) : ["mr", "hi", "en"];
    const toggle = (code: string) => {
      if (selected.includes(code)) {
        if (selected.length <= 1) return;
        onChange(selected.filter((c) => c !== code));
      } else {
        onChange([...selected, code]);
      }
    };
    return (
      <div style={{ padding: "12px 14px", borderRadius: 12, border: "1px solid var(--border)", background: "#ffffff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span style={{ fontWeight: 600, fontSize: "0.94rem" }}>{def.label}</span>
          {isModified && onResetKey && (
            <button type="button" className="btn-outline btn-sm" onClick={onResetKey}>Reset</button>
          )}
        </div>
        <div className="muted" style={{ fontSize: "0.82rem", margin: "2px 0 10px" }}>{def.description}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[
            { code: "mr", label: "Marathi (mr)" },
            { code: "hi", label: "Hindi (hi)" },
            { code: "en", label: "English (en)" },
          ].map((lang) => {
            const active = selected.includes(lang.code);
            return (
              <button
                key={lang.code}
                type="button"
                className={active ? "btn btn-sm" : "btn-outline btn-sm"}
                onClick={() => toggle(lang.code)}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "12px 14px", borderRadius: 12, border: "1px solid var(--border)", background: "#ffffff", display: "grid", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <label style={{ fontWeight: 600, fontSize: "0.94rem" }}>
          {def.label}{" "}
          {isModified && <span className="pill" style={{ fontSize: "0.7rem", marginLeft: 6 }}>Modified</span>}
        </label>
        {isModified && onResetKey && (
          <button type="button" className="btn-outline btn-sm" onClick={onResetKey}>
            Reset
          </button>
        )}
      </div>
      <div className="muted" style={{ fontSize: "0.82rem" }}>{def.description}</div>

      {def.type === "select" ? (
        <select
          className="input"
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        >
          {(def.options ?? []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : def.type === "textarea" ? (
        <textarea
          className="input"
          rows={3}
          value={String(value ?? "")}
          placeholder={def.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : def.type === "number" ? (
        <input
          type="number"
          className="input"
          value={value === undefined || value === null ? "" : String(value)}
          min={def.min}
          max={def.max}
          step={def.step ?? 1}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        />
      ) : (
        <input
          type="text"
          className="input"
          value={String(value ?? "")}
          placeholder={def.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
