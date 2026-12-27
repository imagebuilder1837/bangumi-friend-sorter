import test from "node:test";
import assert from "node:assert/strict";
import {
  statusFor,
  mainSortControl,
  directionButtonsFor,
} from "../support/sort-bar.mjs";
import { initializeRefreshPage } from "../support/refresh-page.mjs";
import { waitForCondition } from "../support/timing.mjs";
import { tietieDocumentFor } from "../support/tietie.mjs";

test("和 TA 贴贴完整获取后按内容链接去重并稳定排序可靠零", async () => {
  const requests = [];
  const page = await initializeRefreshPage({
    entries: [
      { href: "/user/friend-a", name: "甲" },
      { href: "/user/friend-b", name: "乙" },
      { href: "/user/friend-c", name: "丙" },
      { href: "/user/missing", name: "零" },
    ],
    now: 100_000,
    domParser: {
      parseFromString: (url) =>
        tietieDocumentFor({
          category: new URL(url, "https://bgm.tv").searchParams.get("type"),
        }),
    },
    fetchImpl: async (url) => {
      requests.push(url);
      return {
        ok: true,
        headers: { get: () => null },
        url: new URL(url, "https://bgm.tv").href,
        text: async () => url,
      };
    },
  });

  mainSortControl(page, "和 TA 贴贴").click();
  await waitForCondition(() =>
    /获取完成|获取失败/.test(statusFor(page).textContent),
  );
  assert.equal(statusFor(page).textContent, "“和 TA 贴贴”获取完成");
  assert.deepEqual(requests, [
    "/user/viewed/timeline?type=say",
    "/user/viewed/timeline?type=subject",
    "/user/viewed/timeline?type=say&page=2",
    "/user/viewed/timeline?type=subject&page=2",
  ]);

  assert.deepEqual(
    page.list.children.map(({ textContent }) => textContent),
    ["乙", "甲", "丙", "零"],
  );

  const directionButtons = directionButtonsFor(page);
  directionButtons[0].click();
  assert.deepEqual(
    page.list.children.map(({ textContent }) => textContent),
    ["零", "丙", "甲", "乙"],
  );
});
