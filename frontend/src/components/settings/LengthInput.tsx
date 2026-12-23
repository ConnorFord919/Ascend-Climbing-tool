import { useEffect, useRef, useState } from "react";
import type { UnitSystem } from "../../types/account";
import { cmToFeetInches, feetInchesToCm, INCHES_PER_FOOT } from "../../utils/units";
import { inputClass, labelClass } from "../formStyles";

interface LengthFieldProps {
  label: string;
  limits: { min: number; max: number }; // in cm
  value: number | null;
  onChange: (value: number | null) => void;
}

const toText = (value: number | null) => (value === null ? "" : String(value));

function CmInput({ label, limits, value, onChange }: LengthFieldProps) {
  const [text, setText] = useState(toText(value));

  return (
    <label className={labelClass}>
      {label} (cm)
      <input
        type="number"
        step="0.1"
        min={limits.min}
        max={limits.max}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value === "" ? null : Number(e.target.value));
        }}
        className={inputClass}
      />
    </label>
  );
}

const formatFeetInches = ({ feet, inches }: { feet: number; inches: number }) => `${feet} ft ${inches} in`;

function FeetInchesInput({ label, limits, value, onChange }: LengthFieldProps) {
  const initial = value === null ? null : cmToFeetInches(value);
  const [feet, setFeet] = useState(toText(initial?.feet ?? null));
  const [inches, setInches] = useState(toText(initial?.inches ?? null));
  const min = cmToFeetInches(limits.min);
  const max = cmToFeetInches(limits.max);

  // min/max can only limit feet and inches separately, so check the total here.
  const feetRef = useRef<HTMLInputElement>(null);
  const isOutOfRange = value !== null && (value < limits.min || value > limits.max);
  const rangeError = isOutOfRange
    ? `${label} must be between ${formatFeetInches(min)} and ${formatFeetInches(max)}.`
    : "";
  useEffect(() => {
    feetRef.current?.setCustomValidity(rangeError);
  }, [rangeError]);

  function handleChange(newFeet: string, newInches: string) {
    setFeet(newFeet);
    setInches(newInches);
    onChange(newFeet === "" && newInches === "" ? null : feetInchesToCm(Number(newFeet), Number(newInches)));
  }

  return (
    <div className="flex gap-4">
      <label className={`${labelClass} min-w-0 flex-1`}>
        {label} (ft)
        <input
          ref={feetRef}
          type="number"
          min={min.feet}
          max={max.feet}
          required={inches !== ""}
          value={feet}
          onChange={(e) => handleChange(e.target.value, inches)}
          className={inputClass}
        />
      </label>
      <label className={`${labelClass} min-w-0 flex-1`}>
        {label} (in)
        <input
          type="number"
          min={0}
          max={INCHES_PER_FOOT - 1}
          value={inches}
          onChange={(e) => handleChange(feet, e.target.value)}
          className={inputClass}
        />
      </label>
    </div>
  );
}

// A body measurement, entered in cm or in feet and inches. It takes and reports cm, and
// only converts for display. The text being typed is kept in its own state, so converting
// back and forth can't change it mid-edit. An untouched value is never reported, so it
// can't drift through rounding.
function LengthInput({ unitSystem, ...props }: LengthFieldProps & { unitSystem: UnitSystem }) {
  return unitSystem === "metric" ? <CmInput {...props} /> : <FeetInchesInput {...props} />;
}

export default LengthInput;
