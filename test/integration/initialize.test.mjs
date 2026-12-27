import test from "node:test";
import assert from "node:assert/strict";
import {
  persistentFriendCacheStorage,
  openPersistentCache,
  friendCacheStorage,
} from "../support/cache.mjs";
import { waitForCondition } from "../support/timing.mjs";
import { initialize } from "../../src/page/initialize.mjs";
import { friendPageWith } from "../support/dom.mjs";
import {
  mainSortControl,
  dropdownButtonFor,
  statusFor,
  rankFor,
  directionButtonsFor,
} from "../support/sort-bar.mjs";
import { documentFromFixture } from "../support/html.mjs";
import {
  profileStatsDocument,
  relationProfileDocument,
} from "../support/profile.mjs";

test("三个支持站点都使用各自浏览器存储和同源请求刷新两类页面", async () => {
  for (const host of ["bgm.tv", "bangumi.tv", "chii.in"]) {
    const page = friendPageWith([{ href: "/user/friend", name: "好友" }]);
    const requests = [];
    const storage = persistentFriendCacheStorage();
    await initialize({
      document: page.document,
      window: {
        location: { href: `https://${host}/user/viewed/friends` },
        localStorage: storage,
        indexedDB: storage.indexedDB,
      },
      setTimeout: () => 1,
      clearTimeout() {},
      domParser: {
        parseFromString: (html) =>
          html === "timeline"
            ? documentFromFixture("timeline-active-seconds.html")
            : profileStatsDocument(),
      },
      fetchImpl: async (url, options) => {
        requests.push([url, options]);
        return {
          ok: true,
          headers: { get: () => null },
          text: async () =>
            url.endsWith("/timeline") ? "timeline" : "profile",
        };
      },
    });
    mainSortControl(page, "上次活跃").click();
    dropdownButtonFor(page, "完成条目数").click();
    await waitForCondition(
      () =>
        requests.length === 2 &&
        statusFor(page).textContent.includes("获取完成"),
    );
    const reopened = await openPersistentCache(storage);
    assert.equal(requests[0][0], "/user/friend/timeline", host);
    assert.equal(requests[0][1].credentials, "same-origin", host);
    assert.equal(requests[1][0], "/user/friend", host);
    assert.equal(requests[1][1].credentials, "same-origin", host);
    assert.equal(reopened.activityFor("friend")?.kind, "active", host);
    assert.equal(reopened.completionFor("friend", "all")?.value, 20, host);
    reopened.close();
  }
});

test("仅有 v2 缓存时仍需增量获取好友", async () => {
  const page = friendPageWith([{ href: "/user/fresh", name: "新鲜" }]);
  const records = {
    fresh: { kind: "active", activityAtSeconds: 1, fetchedAt: 1_000 },
  };
  let requests = 0;
  await initialize({
    document: page.document,
    window: { location: { href: "https://bgm.tv/user/sai/friends" } },
    storage: {
      getItem(key) {
        return key === "bangumi-friend-sorter:activity-cache:v2"
          ? JSON.stringify({ version: 2, records })
          : null;
      },
    },
    http: {
      async fetchActivity() {
        requests += 1;
        return { kind: "http-error", status: 404 };
      },
    },
    now: () => 1_000,
    setTimeout: () => 1,
    clearTimeout() {},
  });
  mainSortControl(page, "上次活跃").click();
  assert.equal(requests, 1);
});

test("初始化按当前访问者隔离喜好契合缓存", async () => {
  const now = 100_000;
  const storage = friendCacheStorage({
    friend: {
      relation: { "visitor-a": { syncRate: { value: 90, fetchedAt: now } } },
    },
  });
  for (const [visitor, expected] of [
    ["visitor-a", 0],
    ["visitor-b", 1],
  ]) {
    const page = friendPageWith([{ href: "/user/friend", name: "好友" }]);
    let requests = 0;
    await initialize({
      document: page.document,
      window: {
        CHOBITS_USERNAME: visitor,
        location: { href: "https://bgm.tv/user/viewed/friends" },
      },
      storage,
      now: () => now,
      http: {
        async fetchProfile() {
          requests += 1;
          return { kind: "http-error", status: 404 };
        },
      },
      setTimeout: () => 1,
      clearTimeout() {},
    });
    dropdownButtonFor(page, "喜好契合").click();
    assert.equal(requests, expected);
  }
});

test("纯空白展示名称的好友也按网页默认顺序获得名次", async () => {
  const page = friendPageWith([
    { href: "/user/normal", name: "正常好友" },
    { href: "/user/ato", name: "\u3000" },
  ]);
  await initialize({
    document: page.document,
    window: { location: { href: "https://bgm.tv/user/sai/friends" } },
  });
  assert.deepEqual(page.list.children.map(rankFor), ["#1", "#2"]);
});

test("切换排序目标后方向文案随之变化，各主按钮分别记忆方向", async () => {
  const failedRequest = async () => ({ kind: "http-error", status: 404 });
  const page = friendPageWith([
    { href: "/user/z", name: "Zed" },
    { href: "/user/a", name: "Ada" },
  ]);
  await initialize({
    document: page.document,
    window: {
      CHOBITS_USERNAME: "visitor",
      location: { href: "https://bgm.tv/user/sai/friends" },
    },
    http: {
      fetchActivity: failedRequest,
      fetchProfile: failedRequest,
      fetchTietiePage: failedRequest,
    },
    setTimeout: () => 1,
    clearTimeout() {},
  });

  const directionButtons = directionButtonsFor(page);
  const added = mainSortControl(page, "加好友时间");
  assert.equal(added.getAttribute("aria-current"), "true");
  const time = ["从旧到新", "从新到旧"];
  const numeric = ["从低到高", "从高到低"];
  for (const [button, labels] of [
    [mainSortControl(page, "名称"), ["升序", "降序"]],
    [mainSortControl(page, "上次活跃"), time],
    [mainSortControl(page, "和 TA 贴贴"), numeric],
    [dropdownButtonFor(page, "喜好契合"), numeric],
    [dropdownButtonFor(page, "完成条目数"), numeric],
  ]) {
    button.click();
    assert.deepEqual(
      directionButtons.map(({ textContent }) => textContent),
      labels,
    );
    directionButtons[0].click();
    added.click();
    button.click();
    assert.equal(directionButtons[0].getAttribute("aria-current"), "true");
    directionButtons[1].click();
    assert.equal(directionButtons[1].getAttribute("aria-current"), "true");
  }
});

test("页面按用户标识去重后主页任务只请求保留的好友", async () => {
  const page = friendPageWith([
    { href: "/user/a", name: "A1" },
    { href: "/user/a", name: "A2" },
  ]);
  const requests = [];
  await initialize({
    document: page.document,
    window: {
      CHOBITS_USERNAME: "visitor",
      location: { href: "https://bgm.tv/user/viewed/friends" },
    },
    now: () => 100_000,
    domParser: {
      parseFromString: () => relationProfileDocument({ syncRate: "50%" }),
    },
    fetchImpl: async (url) => {
      requests.push(url);
      return { ok: true, text: async () => "profile" };
    },
    setTimeout: () => 1,
    clearTimeout() {},
  });

  dropdownButtonFor(page, "喜好契合").click();
  await waitForCondition(() =>
    statusFor(page).textContent.includes("获取完成"),
  );
  assert.deepEqual(requests, ["/user/a"]);
});
