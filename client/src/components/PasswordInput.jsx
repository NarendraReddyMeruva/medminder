import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Check, X } from 'lucide-react';

const PasswordInput = ({ value, onChange, placeholder = "Enter password", id = "password", name = "password" }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [strength, setStrength] = useState({ score: 0, text: 'Weak', color: 'bg-red-500' });
  const [checks, setChecks] = useState({
    length: false,
    lowercase: false,
    uppercase: false,
    number: false,
    special: false
  });

  useEffect(() => {
    const checkLength = value.length >= 8;
    const checkLowercase = /[a-z]/.test(value);
    const checkUppercase = /[A-Z]/.test(value);
    const checkNumber = /[0-9]/.test(value);
    const checkSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(value);

    setChecks({
      length: checkLength,
      lowercase: checkLowercase,
      uppercase: checkUppercase,
      number: checkNumber,
      special: checkSpecial
    });

    let score = 0;
    if (value.length >= 6) score += 1;
    if (value.length >= 8) score += 1;
    if (checkLowercase && checkUppercase) score += 1;
    if (checkNumber) score += 1;
    if (checkSpecial) score += 1;

    let text = 'Weak';
    let color = 'bg-red-500';
    if (score >= 4) {
      text = 'Strong';
      color = 'bg-emerald-500';
    } else if (score >= 2) {
      text = 'Medium';
      color = 'bg-amber-500';
    }

    setStrength({ score, text, color });
  }, [value]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <input
          type={showPassword ? "text" : "password"}
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 pr-10 text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none"
        >
          {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>

      {value.length > 0 && (
        <div className="space-y-3 rounded-lg bg-slate-50 p-3 border border-slate-200">
          {/* Strength Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-500">Password Strength:</span>
              <span className={
                strength.text === 'Strong' ? 'text-emerald-600' :
                strength.text === 'Medium' ? 'text-amber-600' : 'text-red-600'
              }>{strength.text}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${strength.color}`}
                style={{ width: `${(strength.score / 5) * 100}%` }}
              />
            </div>
          </div>

          {/* Validation Checklist */}
          <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600 sm:grid-cols-2">
            <div className="flex items-center gap-1.5">
              {checks.length ? (
                <Check size={14} className="text-emerald-500 font-bold" />
              ) : (
                <X size={14} className="text-slate-300" />
              )}
              <span className={checks.length ? "text-slate-950 font-medium" : "text-slate-400"}>8+ Characters</span>
            </div>
            <div className="flex items-center gap-1.5">
              {checks.lowercase ? (
                <Check size={14} className="text-emerald-500 font-bold" />
              ) : (
                <X size={14} className="text-slate-300" />
              )}
              <span className={checks.lowercase ? "text-slate-950 font-medium" : "text-slate-400"}>Lowercase letter</span>
            </div>
            <div className="flex items-center gap-1.5">
              {checks.uppercase ? (
                <Check size={14} className="text-emerald-500 font-bold" />
              ) : (
                <X size={14} className="text-slate-300" />
              )}
              <span className={checks.uppercase ? "text-slate-950 font-medium" : "text-slate-400"}>Uppercase letter</span>
            </div>
            <div className="flex items-center gap-1.5">
              {checks.number ? (
                <Check size={14} className="text-emerald-500 font-bold" />
              ) : (
                <X size={14} className="text-slate-300" />
              )}
              <span className={checks.number ? "text-slate-950 font-medium" : "text-slate-400"}>At least 1 digit</span>
            </div>
            <div className="flex items-center gap-1.5 sm:col-span-2">
              {checks.special ? (
                <Check size={14} className="text-emerald-500 font-bold" />
              ) : (
                <X size={14} className="text-slate-300" />
              )}
              <span className={checks.special ? "text-slate-950 font-medium" : "text-slate-400"}>Special symbol (!@#$%^&*)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PasswordInput;
