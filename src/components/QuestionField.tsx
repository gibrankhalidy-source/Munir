import type { Question } from "../lib/questionnaire";

interface Props {
  question: Question;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
}

export function QuestionField({ question, value, onChange, disabled }: Props) {
  const options: { value: string; label: string }[] = Array.isArray(question.config?.options)
    ? question.config.options
    : [];

  if (question.type === "short_text") {
    return (
      <input
        className="input"
        type="text"
        value={String(value ?? "")}
        placeholder={question.config?.placeholder ?? "Tuliskan jawaban Anda"}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    );
  }

  if (question.type === "long_text") {
    return (
      <textarea
        className="textarea"
        rows={Number(question.config?.rows ?? 4)}
        value={String(value ?? "")}
        placeholder={question.config?.placeholder ?? "Tuliskan jawaban Anda"}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    );
  }

  if (question.type === "numeric") {
    return (
      <input
        className="input"
        type="number"
        min={question.config?.min}
        max={question.config?.max}
        step={question.config?.step ?? 1}
        value={value === undefined || value === null ? "" : String(value)}
        placeholder={question.config?.placeholder ?? ""}
        onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))}
        style={{ maxWidth: 220 }}
        disabled={disabled}
      />
    );
  }

  if (question.type === "dropdown") {
    return (
      <select
        className="select"
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        <option value="">— Pilih jawaban —</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (question.type === "multi") {
    const selected = Array.isArray(value) ? (value as string[]).map(String) : [];
    return (
      <div>
        {options.map((option) => {
          const checked = selected.includes(option.value);
          return (
            <label className="option" data-checked={checked} key={option.value}>
              <input
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={() => {
                  onChange(
                    checked
                      ? selected.filter((entry) => entry !== option.value)
                      : [...selected, option.value],
                  );
                }}
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
    );
  }

  if (question.type === "yesno") {
    const resolved = options.length
      ? options
      : [
          { value: "ya", label: "Ya" },
          { value: "tidak", label: "Tidak" },
        ];
    return (
      <div className="scale__row">
        {resolved.map((option) => (
          <button
            type="button"
            key={option.value}
            className="scale__option"
            data-checked={String(value ?? "") === option.value}
            onClick={() => onChange(option.value)}
            disabled={disabled}
            style={{ flex: "0 0 auto", padding: "10px 22px" }}
          >
            {option.label}
          </button>
        ))}
      </div>
    );
  }

  if (question.type === "likert" || question.type === "linear") {
    const min = Number(question.config?.scale?.min ?? 1);
    const max = Number(question.config?.scale?.max ?? 5);
    const steps = Array.from({ length: max - min + 1 }, (_, index) => min + index);
    return (
      <div className="scale">
        <div className="scale__row">
          {steps.map((step) => (
            <button
              type="button"
              key={step}
              className="scale__option"
              data-checked={Number(value) === step}
              onClick={() => onChange(step)}
              disabled={disabled}
            >
              {step}
            </button>
          ))}
        </div>
        <div className="scale__labels">
          <span>{question.config?.scale?.minLabel ?? "Sangat rendah"}</span>
          <span>{question.config?.scale?.maxLabel ?? "Sangat tinggi"}</span>
        </div>
      </div>
    );
  }

  if (question.type === "matrix") {
    const rows: string[] = Array.isArray(question.config?.rows) ? question.config.rows : [];
    const columns: string[] = Array.isArray(question.config?.columns)
      ? question.config.columns
      : [];
    const current = (value && typeof value === "object" ? value : {}) as Record<string, string>;
    return (
      <div className="table-wrap">
        <table className="data" style={{ minWidth: 480 }}>
          <thead>
            <tr>
              <th style={{ position: "static" }}>Pernyataan</th>
              {columns.map((column) => (
                <th key={column} style={{ position: "static", textAlign: "center" }}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <td style={{ fontSize: 12.5 }}>{row}</td>
                {columns.map((column) => (
                  <td key={column} style={{ textAlign: "center" }}>
                    <input
                      type="radio"
                      name={`matrix-${question.id}-${row}`}
                      checked={current[row] === column}
                      onChange={() => onChange({ ...current, [row]: column })}
                      style={{ accentColor: "#244B78" }}
                      disabled={disabled}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="scale__row">
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          className="scale__option"
          data-checked={String(value ?? "") === option.value}
          onClick={() => onChange(option.value)}
          disabled={disabled}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
