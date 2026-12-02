import { useId, useState, type InputHTMLAttributes, type Ref } from 'react';

export function AuthInput({
  inputRef,
  revealable,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  revealable?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const input = (
    <input
      {...props}
      type={revealable && visible ? 'text' : props.type}
      ref={inputRef}
      aria-invalid={!!error}
      aria-describedby={error ? id : undefined}
      onInvalid={(event) => setError(event.currentTarget.validationMessage)}
      onBlur={(event) => setError(event.currentTarget.validationMessage)}
      onChange={(event) => {
        if (error) setError(event.currentTarget.validationMessage);
        props.onChange?.(event);
      }}
    />
  );
  return (
    <>
      {revealable ? (
        <div className="password-input">
          {input}
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {visible && <path d="m3 3 18 18" />}
            </svg>
          </button>
        </div>
      ) : (
        input
      )}
      {error && (
        <small id={id} className="text-danger">
          {error}
        </small>
      )}
    </>
  );
}
