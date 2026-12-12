import { apiRequest } from "../api";
import type { UserNotification } from "../types";

export function NotificationsPage({
  notifications,
  token,
  onUpdated,
}: {
  notifications: UserNotification[];
  token: string | null;
  onUpdated: () => void;
}) {
  const unread = notifications.filter((n) => !n.read).length;

  const markRead = async (id: string) => {
    if (!token) return;
    await apiRequest(`/api/notifications/${id}/read`, {
      method: "POST",
      token,
    });
    onUpdated();
  };

  const markAllRead = async () => {
    if (!token) return;
    await apiRequest("/api/notifications/read-all", {
      method: "POST",
      token,
    });
    onUpdated();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Messages &amp; Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Updates on your research commitments, escrow orders, deliveries, and
            account activity.
          </p>
        </div>
        {unread > 0 && token && (
          <button
            type="button"
            onClick={markAllRead}
            className="rounded-md border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Mark All Read ({unread})
          </button>
        )}
      </div>

      {!token ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300">
          Sign in to view your workspace notifications.
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300">
          No notifications yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-4 p-5 ${
                n.read ? "opacity-75" : "bg-teal-50/30 dark:bg-teal-950/15"
              }`}
            >
              <div className="space-y-1 max-w-2xl">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {n.category} · {new Date(n.createdAt).toLocaleString()} ·{" "}
                  {n.read ? "Read" : "Unread"}
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {n.title}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {n.message}
                </p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => void markRead(n.id)}
                  className="rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
