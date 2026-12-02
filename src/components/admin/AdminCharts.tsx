"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const NAVY = "#111c3d";
const BLUE = "#2457e6";
const tooltipStyle = { borderRadius: 12, border: "1px solid #e2e8f0" };
const tick = { fontSize: 11, fill: "#64748b" };

export function RegistrationsChart({ data }: { data: { date: string; registrations: number; approved: number }[] }) {
  return (
    <div className="h-64" data-testid="chart-registrations">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="reg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BLUE} stopOpacity={0.25} />
              <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#eef1f6" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} tick={tick} axisLine={false} tickLine={false} interval={6} />
          <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area type="monotone" dataKey="registrations" name="Registrations" stroke={BLUE} fill="url(#reg)" strokeWidth={2} isAnimationActive={false} />
          <Area type="monotone" dataKey="approved" name="Approved" stroke={NAVY} fill="transparent" strokeWidth={2} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GroupsChart({ data }: { data: { name: string; members: number }[] }) {
  return (
    <div className="h-56" data-testid="chart-groups">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.map((d) => ({ ...d, short: d.name.replace(" Creators", "") }))} margin={{ left: -20, right: 8, top: 8 }}>
          <CartesianGrid stroke="#eef1f6" vertical={false} />
          <XAxis dataKey="short" tick={tick} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="members" name="Members" fill={NAVY} radius={[8, 8, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusChart({ pending, approved, rejected }: { pending: number; approved: number; rejected: number }) {
  const data = [
    { name: "Approved", value: approved, color: NAVY },
    { name: "Pending", value: pending, color: "#f59e0b" },
    { name: "Rejected", value: rejected, color: "#cbd5e1" },
  ];
  const total = pending + approved + rejected;
  const shown = total ? data : [{ name: "None", value: 1, color: "#e2e8f0" }];
  return (
    <div className="flex h-64 items-center gap-4" data-testid="chart-status">
      <div className="h-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey="value" innerRadius="60%" outerRadius="85%" paddingAngle={2} stroke="none" isAnimationActive={false}>
              {shown.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Pie>
            {total > 0 && <Tooltip contentStyle={tooltipStyle} />}
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} /> {d.name} <strong className="text-navy-950">{d.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
