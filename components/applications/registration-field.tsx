import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRegistration, normalizeRegistration } from "@/lib/applications/schema";

const stars = [
  [23, 12], [30.5, 14], [36, 19.5], [38, 27], [36, 34.5], [30.5, 40],
  [23, 42], [15.5, 40], [10, 34.5], [8, 27], [10, 19.5], [15.5, 14],
];

export function RegistrationField({ registration, onChange }: { registration: string; onChange: (value: string) => void }) {
  return (
    <div className="@container mt-6 max-w-sm">
      <Label htmlFor="registration">Kenteken</Label>
      <div className="relative mt-2 aspect-[52/11] w-full overflow-hidden rounded-[2cqw] border-[0.95cqw] border-[#111] bg-[#f9cf00] focus-within:ring-4 focus-within:ring-orange-500/40">
        <Input
          id="registration"
          className="license-plate-text absolute inset-0 h-full rounded-none border-0 bg-transparent p-0 pl-[9%] text-center uppercase text-[#080808] shadow-none placeholder:text-black/55 focus-visible:ring-0"
          value={formatRegistration(registration)}
          placeholder="12-AB-34"
          maxLength={8}
          onChange={(event) => onChange(normalizeRegistration(event.target.value).slice(0, 6))}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <svg aria-hidden="true" focusable="false" viewBox="0 0 46 100" className="pointer-events-none absolute inset-y-0 left-0 h-full w-[9%] bg-[#003399]">
          <g fill="#ffdf00">
            {stars.map(([x, y]) => (
              <path key={`${x}-${y}`} transform={`translate(${x} ${y})`} d="M0-3.5 0.8-1.1 3.35-1.1 1.28.42 2.06 2.84 0 1.34-2.06 2.84-1.28.42-3.35-1.1-.8-1.1Z" />
            ))}
          </g>
          <text x="23" y="85" fill="white" textAnchor="middle" fontSize="24" fontWeight="bold">NL</text>
        </svg>
      </div>
    </div>
  );
}
