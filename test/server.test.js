import test from "node:test";
import assert from "node:assert/strict";

const {
  zonedParts,
  eveningEmail,
  morningEmail,
  sanitizeTasks,
  sanitizeTime,
  normalizeState,
  mergeTasksPreservingCompletions,
} = await import("../server.js");

test("uses Australia/Sydney calendar time", () => {
  assert.deepEqual(zonedParts(new Date("2026-06-20T12:00:00.000Z")), {
    date: "2026-06-20",
    time: "22:00",
  });
});

test("creates the evening reminder email", () => {
  const email = eveningEmail();
  assert.match(email.subject, /今晚 10 点/);
  assert.match(email.html, /填写明日待办/);
  assert.match(email.html, /早上 7:30/);
});

test("creates a safe morning email", () => {
  const email = morningEmail("2099-01-01");
  assert.match(email.subject, /今日 To-do List/);
  assert.match(email.html, /今天还没有安排/);
});

test("sanitizes cloud state input", () => {
  assert.deepEqual(
    sanitizeTasks({
      "2026-06-21": [
        { id: 12, text: "  完成提案  ", completed: 1 },
        { text: "", completed: false },
      ],
      invalid: [{ text: "ignored" }],
    }),
    {
      "2026-06-21": [{ id: "12", text: "完成提案", completed: true }],
    },
  );
  assert.equal(sanitizeTime("07:30", "08:00"), "07:30");
  assert.equal(sanitizeTime("7:30", "08:00"), "08:00");
});

test("normalizes persisted state safely", () => {
  assert.deepEqual(normalizeState({ tasks: { "2026-06-21": [] } }).settings, {
    eveningTime: "22:00",
    morningTime: "07:30",
  });
});

test("preserves completed status when syncing stale tasks", () => {
  assert.deepEqual(
    mergeTasksPreservingCompletions(
      {
        "2026-08-17": [
          { id: "a", text: "旧设备还没同步", completed: false },
          { id: "b", text: "新任务", completed: false },
        ],
      },
      {
        "2026-08-17": [
          { id: "a", text: "旧设备还没同步", completed: true },
          { id: "deleted", text: "已经删除", completed: true },
        ],
      },
    ),
    {
      "2026-08-17": [
        { id: "a", text: "旧设备还没同步", completed: true },
        { id: "b", text: "新任务", completed: false },
      ],
    },
  );
});

import { carryForward } from "../carry.js";

for (const gap of [1, 2, 7]) {
  test("carry pending tasks once across "+gap+" days and stop after completion", () => {
    const source = "2026-12-18";
    const date = "2026-12-"+(18+gap);
    const tasks = {
      [source]: [{id:"a", text:"pending", completed:false}, {id:"b", text:"done", completed:true}],
      [date]: [{id:"c", text:"new", completed:false}],
    };
    if (gap > 1) tasks["2026-12-19"] = [];
    assert.equal(carryForward(tasks, date), true);
    assert.equal(carryForward(tasks, date), false);
    assert.deepEqual(tasks[date].map(t=>t.id), ["c","a"]);
    tasks[date][1].completed = true;
    carryForward(tasks, "2027-01-01");
    assert.deepEqual(tasks["2027-01-01"].map(t=>t.id), ["c"]);
  });
}

test("cleared completions stop older tasks returning across a gap", () => {
  const tasks = sanitizeTasks({
    "2026-12-18": [{id:"a", text:"task", completed:false}],
    "2026-12-19": [{id:"a", text:"task", completed:true, cleared:true}],
    "2026-12-26": [{id:"a", text:"task", completed:false, carriedFrom:"2026-12-18"}],
  });
  carryForward(tasks, "2026-12-26");
  assert.deepEqual(tasks["2026-12-26"], []);
});
