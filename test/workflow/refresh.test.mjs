import test from "node:test";
import assert from "node:assert/strict";
import { createFriendCache } from "../../src/cache/friend-cache.mjs";
import { friendCacheStorage, storedCompletion } from "../support/cache.mjs";
import { createSessionHarness } from "../support/session.mjs";

test("时间胶囊返回四零四时计入失败且不覆盖缓存", async () => {
  const progress = [];
  const cache = createFriendCache(null);
  const { finished, lastMessage, session } = createSessionHarness({
    cache,
    friends: [{ userIdentifier: "missing" }],
    runtime: {
      http: {
        fetchActivity: async () => ({ kind: "http-error", status: 404 }),
      },
      now: () => 1_000,
      onProgress: (completed, total) => progress.push([completed, total]),
    },
  });

  session.choose("activity");
  await finished;

  assert.equal(lastMessage(), "“上次活跃”获取完成，1 人失败");
  assert.equal(cache.activityFor("missing"), undefined);
  assert.deepEqual(progress, [
    [0, 1],
    [1, 1],
  ]);
});

test("主页请求或解析失败时计入失败且保留完成和契合缓存", async () => {
  const now = 100_000;
  const staleFetchedAt = now - 72 * 60 * 60 * 1_000 - 1;
  const oldCompletion = { value: 7, fetchedAt: staleFetchedAt };
  const oldRecord = {
    ...storedCompletion(oldCompletion.value, oldCompletion.fetchedAt),
    relation: {
      visitor: { syncRate: { value: 55, fetchedAt: staleFetchedAt } },
    },
  };
  for (const failure of [
    { kind: "http-error", status: 404 },
    { kind: "parse-error" },
  ]) {
    const cache = createFriendCache(friendCacheStorage({ friend: oldRecord }));
    const { finished, lastMessage, session } = createSessionHarness({
      cache,
      friends: [{ userIdentifier: "friend" }],
      runtime: {
        http: { fetchProfile: async () => failure },
        now: () => now,
      },
    });

    session.choose("completion", "all");
    await finished;

    assert.equal(lastMessage(), "“完成条目数”获取完成，1 人失败");
    assert.deepEqual(cache.completionFor("friend", "all"), oldCompletion);
    assert.deepEqual(
      cache.relationFor("friend", {
        metric: "syncRate",
        visitorIdentifier: "visitor",
      }),
      oldRecord.relation.visitor.syncRate,
    );
  }
});
