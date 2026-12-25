"use client";

import { useEffect, useMemo, useState } from "react";

type Priority = "low" | "medium" | "high";

type Assignment = {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  priority?: Priority;
  done: boolean;
};

type Filter = "all" | "active" | "done" | "overdue";
type Tab = "dashboard" | "add";
type SortKey = "dueDate" | "title" | "subject" | "priority" | "status";
type SortDir = "asc" | "desc";

const STORAGE_KEY = "assignment-tracker-v1";

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
const PRIORITY_LABEL: Record<Priority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};
const PRIORITY_STYLE: Record<Priority, string> = {
  high: "bg-red-50 text-red-700 ring-red-200",
  medium: "bg-amber-50 text-amber-700 ring-amber-200",
  low: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

function loadAssignments(): Assignment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getPriority(a: Assignment): Priority {
  return a.priority === "low" || a.priority === "high" ? a.priority : "medium";
}

function dueTime(iso: string): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).getTime();
}

function formatDate(iso: string) {
  if (!iso) return "No due date";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function startOfToday(): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime();
}

function isOverdue(a: Assignment) {
  if (a.done) return false;
  const due = dueTime(a.dueDate);
  return due !== null && due < startOfToday();
}

function compareText(a: string, b: string) {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (!x && !y) return 0;
  if (!x) return 1;
  if (!y) return -1;
  return x.localeCompare(y);
}

function compareAssignments(a: Assignment, b: Assignment, key: SortKey) {
  switch (key) {
    case "title":
      return compareText(a.title, b.title);
    case "subject":
      return compareText(a.subject, b.subject);
    case "priority":
      return PRIORITY_RANK[getPriority(a)] - PRIORITY_RANK[getPriority(b)];
    case "status":
      return Number(a.done) - Number(b.done);
    case "dueDate": {
      const ta = dueTime(a.dueDate);
      const tb = dueTime(b.dueDate);
      if (ta === null && tb === null) return 0;
      if (ta === null) return 1;
      if (tb === null) return -1;
      return ta - tb;
    }
  }
}

export default function AssignmentTracker() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [filter, setFilter] = useState<Filter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("dueDate");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [addedMessage, setAddedMessage] = useState("");

  useEffect(() => {
    setAssignments(loadAssignments());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
    }
  }, [assignments, loaded]);

  const stats = useMemo(() => {
    const total = assignments.length;
    const done = assignments.filter((a) => a.done).length;
    const overdue = assignments.filter(isOverdue).length;
    const active = total - done;
    const percent = total ? Math.round((done / total) * 100) : 0;
    return { total, done, active, overdue, percent };
  }, [assignments]);

  const visible = useMemo(() => {
    const list = assignments.filter((a) => {
      if (filter === "active") return !a.done;
      if (filter === "done") return a.done;
      if (filter === "overdue") return isOverdue(a);
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const result = compareAssignments(a, b, sortKey);
      if (result !== 0) return result * dir;
      return compareText(a.title, b.title);
    });
  }, [assignments, filter, sortKey, sortDir]);

  function addAssignment(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    setAssignments((prev) => [
      ...prev,
      {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title: cleanTitle,
        subject: subject.trim(),
        dueDate,
        priority,
        done: false,
      },
    ]);
    setTitle("");
    setSubject("");
    setDueDate("");
    setPriority("medium");
    setAddedMessage(`Added "${cleanTitle}".`);
  }

  function toggleDone(id: string) {
    setAssignments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, done: !a.done } : a)),
    );
  }

  function removeAssignment(id: string) {
    setAssignments((prev) => prev.filter((a) => a.id !== id));
  }

  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "active", label: "To do" },
    { key: "done", label: "Done" },
    { key: "overdue", label: "Overdue" },
  ];

  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "dueDate", label: "Due date" },
    { key: "title", label: "Title" },
    { key: "subject", label: "Subject" },
    { key: "priority", label: "Priority" },
    { key: "status", label: "Status" },
  ];

  const tabs: { key: Tab; label: string }[] = [
    { key: "dashboard", label: "Dashboard" },
    { key: "add", label: "Add New Assignment" },
  ];

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Assignment Tracker</h1>
        <p className="mt-1 text-sm text-slate-600">
          Track assignments, due dates and progress in one place.
        </p>
      </header>

      <nav
        className="flex gap-1 rounded-xl bg-slate-200 p-1"
        aria-label="Tracker tabs"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            aria-current={tab === t.key ? "page" : undefined}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === t.key
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Total" value={stats.total} />
            <StatCard label="To do" value={stats.active} tone="indigo" />
            <StatCard label="Done" value={stats.done} tone="emerald" />
            <StatCard label="Overdue" value={stats.overdue} tone="red" />
          </div>

          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">Progress</span>
              <span className="text-slate-500">{stats.percent}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-1 rounded-lg bg-slate-200 p-1">
              {filters.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-md px-3 py-1 text-sm font-medium transition ${
                    filter === f.key
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-end gap-2">
              <label className="flex flex-col text-xs font-medium text-slate-600">
                Sort by
                <select
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                >
                  {sortOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() =>
                  setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                title="Change sort direction"
              >
                {sortDir === "asc" ? "Asc \u2191" : "Desc \u2193"}
              </button>
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-4 py-10 text-center text-sm text-slate-500">
              {stats.total === 0
                ? "No assignments yet. Go to the Add New Assignment tab."
                : "No assignments in this view."}
            </p>
          ) : (
            <ul className="space-y-2">
              {visible.map((a) => {
                const overdue = isOverdue(a);
                const p = getPriority(a);
                return (
                  <li
                    key={a.id}
                    className="flex items-start gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
                  >
                    <input
                      type="checkbox"
                      checked={a.done}
                      onChange={() => toggleDone(a.id)}
                      className="mt-1 h-4 w-4 cursor-pointer accent-indigo-600"
                      aria-label={`Mark ${a.title} as done`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`font-medium ${
                            a.done
                              ? "text-slate-400 line-through"
                              : "text-slate-900"
                          }`}
                        >
                          {a.title}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${PRIORITY_STYLE[p]}`}
                        >
                          {PRIORITY_LABEL[p]}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        {a.subject && <span>{a.subject}</span>}
                        <span
                          className={
                            overdue ? "font-medium text-red-600" : ""
                          }
                        >
                          {overdue ? "Overdue: " : "Due: "}
                          {formatDate(a.dueDate)}
                        </span>
                        {a.done && <span className="text-emerald-600">Done</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAssignment(a.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      aria-label={`Delete ${a.title}`}
                    >
                      Delete
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab === "add" && (
        <form
          onSubmit={addAssignment}
          className="space-y-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
        >
          <div>
            <h2 className="text-lg font-semibold">Add a new assignment</h2>
            <p className="mt-1 text-sm text-slate-600">
              Fill in the details below. The title is required.
            </p>
          </div>

          <label className="block text-sm font-medium text-slate-700">
            Title
            <input
              type="text"
              placeholder="e.g. Chapter 4 essay"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setAddedMessage("");
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Subject (optional)
              <input
                type="text"
                placeholder="e.g. History"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Due date
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Priority
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!title.trim()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Add assignment
            </button>
            {addedMessage && (
              <p className="text-sm text-emerald-700">{addedMessage}</p>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

function StatCard({
  label,
  value,
  tone = "slate",
}: {
  label: string;
  value: number;
  tone?: "slate" | "indigo" | "emerald" | "red";
}) {
  const toneText = {
    slate: "text-slate-900",
    indigo: "text-indigo-600",
    emerald: "text-emerald-600",
    red: "text-red-600",
  }[tone];
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className={`mt-1 text-2xl font-bold ${toneText}`}>{value}</p>
    </div>
  );
}
