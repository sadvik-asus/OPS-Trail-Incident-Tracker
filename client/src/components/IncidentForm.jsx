import { useState } from 'react';

const EMPTY_FORM = {
  title: '',
  service: '',
  severity: 'Medium',
  description: '',
};

export default function IncidentForm({
  initialValues = EMPTY_FORM,
  submitLabel = 'Create incident',
  submitting = false,
  onSubmit,
}) {
  const [values, setValues] = useState(() => ({ ...EMPTY_FORM, ...initialValues }));

  function update(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function submit(event) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <form className="incident-form" onSubmit={submit}>
      <label>
        Incident title
        <input
          autoFocus
          maxLength={200}
          name="title"
          onChange={update}
          placeholder="e.g. Elevated API latency"
          required
          value={values.title}
        />
      </label>
      <div className="form-row">
        <label>
          Service
          <input
            maxLength={100}
            name="service"
            onChange={update}
            placeholder="e.g. Payments API"
            required
            value={values.service}
          />
        </label>
        <label>
          Severity
          <select name="severity" onChange={update} value={values.severity}>
            {['Low', 'Medium', 'High', 'Critical'].map((severity) => (
              <option key={severity} value={severity}>{severity}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Description
        <textarea
          maxLength={10000}
          name="description"
          onChange={update}
          placeholder="What happened? Include impact, when it started, and any useful context."
          required
          rows={6}
          value={values.description}
        />
      </label>
      <div className="form-actions">
        <button className="button button-primary" disabled={submitting} type="submit">
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
