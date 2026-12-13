// @description Completes all your enrolled Discord quests at once: /quests starts, /quests status shows progress, /quests stop stops
// @version 1.0.0
// @author alex
// @permissions discord

// Based on Equicord's Questify (GPL-3.0-or-later). Phoenix plugins can't reach Discord's internal stores,
// so instead of faking a running game this reports progress straight to the quest API, the same requests
// Questify's auto-complete ends up sending. Stream quests need a real stream and aren't supported.

const SUPPORTED_TASKS = ["WATCH_VIDEO", "WATCH_VIDEO_ON_MOBILE", "PLAY_ON_DESKTOP", "PLAY_ACTIVITY"];
const VIDEO_STEP_SECONDS = 7; // seconds of video reported per request
const HEARTBEAT_INTERVAL_MS = 30 * 1000; // time between play/activity heartbeats

const sleep = (ms) => phoenix.sleep(ms);

let running = false;
let stopRequested = false;
const status = new Map(); // questId -> { name, task, done, target, state, note }

// ---------- API helpers ----------

async function api(method, path, body) {
  const res = method === "get" ? await phoenix.discord.get(path) : await phoenix.discord.post(path, body);
  if (!res.ok) throw new Error(`${method.toUpperCase()} ${path} failed: HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    return {};
  }
}

// The REST API uses snake_case; accept camelCase too in case Phoenix converts it
const pick = (obj, ...keys) => {
  for (const k of keys) if (obj?.[k] != null) return obj[k];
  return undefined;
};

function normalizeQuest(q) {
  const cfg = q.config ?? {};
  const userStatus = pick(q, "user_status", "userStatus") ?? {};
  const taskConfig = pick(cfg, "task_config", "taskConfig", "task_config_v2", "taskConfigV2") ?? {};
  const tasks = taskConfig.tasks ?? {};
  const task = SUPPORTED_TASKS.find((t) => tasks[t] != null);
  return {
    id: q.id,
    name: pick(cfg.messages, "quest_name", "questName") ?? `Quest ${q.id}`,
    enrolled: pick(userStatus, "enrolled_at", "enrolledAt") != null,
    completed: pick(userStatus, "completed_at", "completedAt") != null,
    expired: (() => {
      const expiresAt = pick(cfg, "expires_at", "expiresAt");
      return expiresAt != null && new Date(expiresAt).getTime() <= Date.now();
    })(),
    task,
    taskNames: Object.keys(tasks),
    target: task ? tasks[task].target : 0,
    progress: task ? Math.floor(userStatus.progress?.[task]?.value ?? 0) : 0,
    applicationId: cfg.application?.id ?? (task ? tasks[task].applications?.[0]?.id : undefined),
  };
}

async function fetchQuests() {
  const body = await api("get", "/quests/@me");
  const list = Array.isArray(body) ? body : body.quests ?? [];
  return list.map(normalizeQuest);
}

function readProgress(body, task) {
  const userStatus = pick(body, "user_status", "userStatus") ?? body;
  return {
    value: userStatus?.progress?.[task]?.value ?? 0,
    completed: pick(userStatus, "completed_at", "completedAt") != null,
  };
}

let dmChannelPromise = null;
function getDmChannelId() {
  dmChannelPromise ??= api("get", "/users/@me/channels").then((channels) => {
    const id = channels?.[0]?.id;
    if (!id) throw new Error("Activity quests need at least one open DM");
    return id;
  });
  return dmChannelPromise;
}

// ---------- Task runners ----------

async function runVideo(quest, s) {
  let done = s.done;
  while (true) {
    if (stopRequested) throw new Error("Stopped");
    await sleep(Math.max(0, Math.min(VIDEO_STEP_SECONDS, quest.target - done)) * 1000);

    const next = Math.min(quest.target, done + VIDEO_STEP_SECONDS);
    const body = await api("post", `/quests/${quest.id}/video-progress`, {
      timestamp: Math.min(quest.target, next + Math.random()),
    });
    done = next;
    s.done = done;

    if (pick(body, "completed_at", "completedAt") != null) return;
    if (done >= quest.target) break;
  }
  await api("post", `/quests/${quest.id}/video-progress`, { timestamp: quest.target });
}

async function runHeartbeat(quest, s, heartbeatBody) {
  const url = `/quests/${quest.id}/heartbeat`;
  while (true) {
    if (stopRequested) {
      await api("post", url, { ...heartbeatBody, terminal: true }).catch(() => {});
      throw new Error("Stopped");
    }

    const progress = readProgress(await api("post", url, { ...heartbeatBody, terminal: false }), quest.task);
    s.done = Math.floor(progress.value);

    if (progress.completed || progress.value >= quest.target) {
      await api("post", url, { ...heartbeatBody, terminal: true });
      return;
    }

    const remainingMs = (quest.target - progress.value) * 1000;
    await sleep(Math.min(HEARTBEAT_INTERVAL_MS, remainingMs + 1000));
  }
}

async function runQuest(quest, s) {
  switch (quest.task) {
    case "WATCH_VIDEO":
    case "WATCH_VIDEO_ON_MOBILE":
      return runVideo(quest, s);
    case "PLAY_ON_DESKTOP":
      if (!quest.applicationId) throw new Error("Quest has no game ID");
      return runHeartbeat(quest, s, { application_id: quest.applicationId });
    case "PLAY_ACTIVITY":
      return runHeartbeat(quest, s, { stream_key: `call:${await getDmChannelId()}:1` });
  }
}

// ---------- Run everything ----------

const ICONS = { running: "▶️", done: "✅", failed: "❌", stopped: "⏹️", skipped: "⏭️" };

function statusText() {
  if (status.size === 0) return running ? "Loading your quests..." : "No quest run yet. Use /quests to start.";
  return [...status.values()]
    .map((s) => {
      const amount = s.target ? ` · ${Math.min(s.done, s.target)}/${s.target}s` : "";
      return `${ICONS[s.state]} **${s.name}** · ${s.task}${amount}${s.note ? ` · ${s.note}` : ""}`;
    })
    .join("\n");
}

async function runAll(ctx) {
  running = true;
  stopRequested = false;
  status.clear();

  try {
    const quests = (await fetchQuests()).filter((q) => q.enrolled && !q.completed && !q.expired);
    const runnable = quests.filter((q) => q.task);

    for (const q of quests) {
      status.set(q.id, {
        name: q.name,
        task: q.task ?? q.taskNames.join(", "),
        done: q.progress,
        target: q.target,
        state: q.task ? "running" : "skipped",
        note: q.task ? undefined : "not supported",
      });
    }

    if (runnable.length === 0) {
      ctx.reply(quests.length ? `None of your quests can be done by this plugin:\n${statusText()}` : "You don't have any uncompleted quests!");
      return;
    }

    ctx.reply(`Running ${runnable.length} quest(s) at once. Use /quests status to check on them.\n${statusText()}`);

    await Promise.all(
      runnable.map(async (q) => {
        const s = status.get(q.id);
        try {
          await runQuest(q, s);
          s.state = "done";
          s.done = s.target;
          phoenix.ui.notify({ title: "Quest completed", body: q.name });
        } catch (err) {
          s.state = stopRequested ? "stopped" : "failed";
          if (!stopRequested) s.note = String(err?.message ?? err);
          phoenix.log.warn(`quest ${q.name} ${s.state}:`, String(err?.message ?? err));
        }
      })
    );

    const values = [...status.values()];
    const count = (state) => values.filter((s) => s.state === state).length;
    phoenix.ui.notify({
      title: stopRequested ? "Quests stopped" : "All quests finished",
      body: `${count("done")} done, ${count("failed")} failed, ${count("stopped")} stopped, ${count("skipped")} skipped`,
    });
  } finally {
    running = false;
  }
}

phoenix.commands.register({
  name: "quests",
  description: "Complete all enrolled quests at once (/quests, /quests status, /quests stop)",
  execute(args, ctx) {
    const sub = (args ?? "").trim().toLowerCase();

    if (sub === "status") return void ctx.reply(statusText());

    if (sub === "stop") {
      if (!running) return void ctx.reply("Nothing is running.");
      stopRequested = true;
      return void ctx.reply("Stopping. Each quest stops at its next check, within about 30 seconds.");
    }

    if (running) return void ctx.reply(`Already running:\n${statusText()}`);

    runAll(ctx).catch((err) => {
      running = false;
      ctx.reply(`Couldn't run quests: ${err?.message ?? err}`);
    });
  },
});