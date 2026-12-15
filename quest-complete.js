// @description Completes all your enrolled Discord quests at once from a message's action menu
// @version 1.0.1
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

async function runVideo(quest) {
  let done = quest.progress;
  while (true) {
    await sleep(Math.max(0, Math.min(VIDEO_STEP_SECONDS, quest.target - done)) * 1000);

    const next = Math.min(quest.target, done + VIDEO_STEP_SECONDS);
    const body = await api("post", `/quests/${quest.id}/video-progress`, {
      timestamp: Math.min(quest.target, next + Math.random()),
    });
    done = next;

    if (pick(body, "completed_at", "completedAt") != null) return;
    if (done >= quest.target) break;
  }
  await api("post", `/quests/${quest.id}/video-progress`, { timestamp: quest.target });
}

async function runHeartbeat(quest, heartbeatBody) {
  const url = `/quests/${quest.id}/heartbeat`;
  while (true) {
    const progress = readProgress(await api("post", url, { ...heartbeatBody, terminal: false }), quest.task);

    if (progress.completed || progress.value >= quest.target) {
      await api("post", url, { ...heartbeatBody, terminal: true });
      return;
    }

    const remainingMs = (quest.target - progress.value) * 1000;
    await sleep(Math.min(HEARTBEAT_INTERVAL_MS, remainingMs + 1000));
  }
}

async function runQuest(quest) {
  switch (quest.task) {
    case "WATCH_VIDEO":
    case "WATCH_VIDEO_ON_MOBILE":
      return runVideo(quest);
    case "PLAY_ON_DESKTOP":
      if (!quest.applicationId) throw new Error("Quest has no game ID");
      return runHeartbeat(quest, { application_id: quest.applicationId });
    case "PLAY_ACTIVITY":
      return runHeartbeat(quest, { stream_key: `call:${await getDmChannelId()}:1` });
  }
}

// ---------- Run everything ----------

async function runAll() {
  if (running) {
    phoenix.ui.toast("Quests are already running.");
    return;
  }

  running = true;
  try {
    const quests = (await fetchQuests()).filter((q) => q.enrolled && !q.completed && !q.expired);
    const runnable = quests.filter((q) => q.task);
    const skippedCount = quests.length - runnable.length;

    if (runnable.length === 0) {
      phoenix.ui.toast(
        quests.length
          ? "None of your enrolled quests are supported by this plugin."
          : "You don't have any uncompleted quests."
      );
      return;
    }

    phoenix.ui.toast(`Starting ${runnable.length} quest(s)...`);

    let doneCount = 0;
    let failedCount = 0;

    await Promise.all(
      runnable.map(async (q) => {
        try {
          await runQuest(q);
          doneCount += 1;
          phoenix.ui.notify({ title: "Quest completed", body: q.name });
        } catch (err) {
          failedCount += 1;
          phoenix.log.warn(`quest ${q.name} failed:`, String(err?.message ?? err));
        }
      })
    );

    phoenix.ui.notify({
      title: "All quests finished",
      body: `${doneCount} done, ${failedCount} failed, ${skippedCount} skipped`,
    });
  } finally {
    running = false;
  }
}

phoenix.ui.addMessageAction({
  label: "Complete Quests",
  onPress() {
    runAll().catch((err) => {
      phoenix.log.error("quest runner error:", String(err?.message ?? err));
      phoenix.ui.toast(`Couldn't run quests: ${err?.message ?? err}`);
    });
  },
});