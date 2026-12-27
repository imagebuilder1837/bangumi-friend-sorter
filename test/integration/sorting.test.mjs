import test from "node:test";
import assert from "node:assert/strict";
import {
  mainSortControl,
  directionButtonsFor,
  rankFor,
} from "../support/sort-bar.mjs";
import { documentFromFixture } from "../support/html.mjs";
import {
  initializeRefreshPage,
  refreshResponseFor,
} from "../support/refresh-page.mjs";

test("页面按排序维度记忆方向，名次跟随展示顺序", async () => {
  const page = await initializeRefreshPage({
    entries: [
      { href: "/user/z", name: "Zed" },
      { href: "/user/b", name: "Bob" },
      { href: "/user/a", name: "Ada" },
    ],
    now: 1_000,
  });
  const pairs = () =>
    page.list.children.map((item) => [item.textContent, rankFor(item)]);
  const directionButtons = directionButtonsFor(page);
  const nameButton = mainSortControl(page, "名称");
  nameButton.click();
  assert.deepEqual(pairs(), [
    ["Ada", "#1"],
    ["Bob", "#2"],
    ["Zed", "#3"],
  ]);
  directionButtons[1].click();
  assert.deepEqual(pairs(), [
    ["Zed", "#1"],
    ["Bob", "#2"],
    ["Ada", "#3"],
  ]);
  mainSortControl(page, "加好友时间").click();
  assert.equal(directionButtons[0].getAttribute("aria-current"), "true");
  directionButtons[1].click();
  assert.deepEqual(
    page.list.children.map((item) => item.textContent),
    ["Ada", "Bob", "Zed"],
  );
  nameButton.click();
  assert.equal(directionButtons[1].getAttribute("aria-current"), "true");
  assert.deepEqual(
    page.list.children.map((item) => item.textContent),
    ["Zed", "Bob", "Ada"],
  );
});

test("上次活跃刷新完成后沿用刷新期间选择的方向", async () => {
  const now = Date.now();
  const page = await initializeRefreshPage({
    entries: [
      { href: "/user/a", name: "Ada" },
      { href: "/user/b", name: "Bob" },
    ],
    now,
    records: {
      b: {
        activity: {
          kind: "active",
          activityAtSeconds: Date.UTC(2026, 7, 27) / 1_000,
          fetchedAt: now,
        },
      },
    },
    domParser: {
      parseFromString: () =>
        documentFromFixture("timeline-active-seconds.html"),
    },
    fetchImpl: async (url) => refreshResponseFor(url),
  });
  mainSortControl(page, "上次活跃").click();
  directionButtonsFor(page)[0].click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(
    page.list.children.map((item) => item.textContent),
    ["Ada", "Bob"],
  );
});
