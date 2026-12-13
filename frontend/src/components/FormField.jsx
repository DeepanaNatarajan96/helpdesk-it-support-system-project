/** Label + input + error message, so every form looks and behaves the same. */
export default function FormField({ label, required, error, hint, htmlFor, children }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      {label && (
        <label htmlFor={htmlFor}>
          {label} {required && <span className="required">*</span>}
        </label>
      )}
      {children}
      {error ? <div className="field-error">{error}</div> : hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}
