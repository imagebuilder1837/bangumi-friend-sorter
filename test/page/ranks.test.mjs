import test from "node:test";
import assert from "node:assert/strict";
import { createSortBar } from "../../src/page/sort-bar.mjs";
import { friendPageWith } from "../support/dom.mjs";
import {
  rankFor,
  statusFor,
  renderState,
  sortBarUnderTest,
} from "../support/sort-bar.mjs";

test("首次渲染条目已就位时只标注名次，不移动列表项", () => {
  const page = friendPageWith([
    { href: "/user/a", name: "A" },
    { href: "/user/b", name: "B" },
  ]);
  const sortBar = sortBarUnderTest(page);
  const appendedNodes = [];
  const originalAppend = page.list.append.bind(page.list);
  page.list.append = (...nodes) => {
    appendedNodes.push(...nodes);
    return originalAppend(...nodes);
  };

  sortBar.render(
    renderState({
      orderedFriends: [{ originalIndex: 0 }, { originalIndex: 1 }],
    }),
  );
  assert.deepEqual(appendedNodes, []);
  assert.deepEqual(page.list.children.map(rankFor), ["#1", "#2"]);
});

test("缺少观察器时，后续渲染按可见好友重新编号并保留隐藏项的旧名次", () => {
  const page = friendPageWith([
    { href: "/user/a", name: "A" },
    { href: "/user/b", name: "B" },
    { href: "/user/c", name: "C" },
  ]);
  const sortBar = sortBarUnderTest(page);
  const ordered = [
    { originalIndex: 0 },
    { originalIndex: 1 },
    { originalIndex: 2 },
  ];
  sortBar.render(renderState({ orderedFriends: ordered }));
  page.list.children[1].style.display = "none";
  sortBar.render(renderState({ orderedFriends: ordered }));
  assert.deepEqual(page.list.children.map(rankFor), ["#1", "#2", "#2"]);

  page.list.children[1].style.display = "";
  sortBar.render(renderState({ orderedFriends: ordered }));
  assert.deepEqual(page.list.children.map(rankFor), ["#1", "#2", "#3"]);
});

test("好友视图挂起期间只更新提示，祖先恢复显示时自动呈现最新顺序和名次", () => {
  const page = friendPageWith([
    { href: "/user/a", name: "A" },
    { href: "/user/b", name: "B" },
    { href: "/user/c", name: "C" },
  ]);
  const html = page.document.createElement("html");
  const body = page.document.createElement("body");
  body.append(page.list);
  html.append(body);
  let notifyRoot;
  const sortBar = createSortBar(page.document, {
    list: page.list,
    mutationObserver: class {
      constructor(callback) {
        this.callback = callback;
      }
      observe(target) {
        if (target === html) notifyRoot = this.callback;
      }
    },
  });
  sortBar.bind({ selectCriterion: () => {}, selectDirection: () => {} });
  sortBar.mount();
  const ordered = [
    { originalIndex: 0 },
    { originalIndex: 1 },
    { originalIndex: 2 },
  ];
  sortBar.render(renderState({ orderedFriends: ordered }));

  page.list.style = { display: "none" };
  notifyRoot();
  sortBar.render(
    renderState({
      orderedFriends: [...ordered].reverse(),
      statusMessage: "挂起期间的提示",
    }),
  );
  assert.equal(statusFor(page).textContent, "挂起期间的提示");
  const latestOrder = [ordered[1], ordered[0], ordered[2]];
  sortBar.render(renderState({ orderedFriends: latestOrder }));
  assert.deepEqual(
    page.list.children.map((item) => item.textContent),
    ["A", "B", "C"],
  );
  assert.deepEqual(page.list.children.map(rankFor), ["#1", "#2", "#3"]);

  page.list.style = { display: "" };
  notifyRoot();
  assert.deepEqual(
    page.list.children.map((item) => item.textContent),
    ["B", "A", "C"],
  );
  assert.deepEqual(page.list.children.map(rankFor), ["#1", "#2", "#3"]);

  const sentinel = page.document.createElement("span");
  page.list.append(sentinel);
  notifyRoot();
  assert.equal(page.list.children.at(-1), sentinel);
});
